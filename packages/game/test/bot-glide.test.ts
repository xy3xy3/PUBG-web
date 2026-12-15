import assert from 'node:assert/strict'
import test from 'node:test'
import {aircraftAt,botInput,createGame,landingHeight,NETWORK_HZ,neutral,predict,step,world,type Point} from '../src/index.js'

const dt=1/NETWORK_HZ
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

for(const seed of [771,2,37,509,9001])test('solo canopies glide on final approach and flare near real loot, seed '+seed,()=>{
  const s=createGame({mode:'br',teamSize:1,bots:true,difficulty:'normal',seed},
    [{id:'human',team:0,name:'Pilot'}])
  s.phase='playing'
  const bots=s.players.filter(p=>p.bot)
  assert.equal(bots.length,99)
  const arrivals=new Set<string>()
  let cruise=0,approach=0,continuous=0,flare=0,nearby=0
  // Isolate the actual bot controller and flight physics. Stop each solo
  // trace at touchdown so combat or a post-landing jog cannot count as glide.
  for(const p of bots){
    let open:Point|undefined,low:Point|undefined
    let slow=0,longest=0,peak=0
    for(let tick=0;tick<60*NETWORK_HZ;tick++){
      s.time=tick*dt
      s.plane=aircraftAt(s.flight,s.time)
      const {x,z}=p
      predict(s,p,botInput(s,p,dt),dt)
      if(p.motion==='ground'||p.motion==='swim')break
      if(p.motion!=='chute'||p.deploy!==1)continue
      // Measure world displacement after inflation, not desired input,
      // aircraft travel or the distance already covered in free fall.
      const speed=distance({x,z},p)/dt
      const height=p.y-landingHeight(s,p.x,p.z,p.y)
      open??={x:p.x,z:p.z}
      if(height>12)low=undefined
      else low??={x:p.x,z:p.z}
      slow=height>3&&speed<1.5?slow+dt:0
      longest=Math.max(longest,slow)
      peak=Math.max(peak,speed)
    }
    assert.equal(p.motion,'ground',p.id)
    arrivals.add(p.x.toFixed(1)+':'+p.z.toFixed(1))
    assert.ok(open&&low,p.id)
    assert.equal(p.slots.some(Boolean),false)
    if(distance(open,p)>8)cruise++
    if(distance(low,p)>3)approach++
    if(longest<2)continuous++
    if(Math.hypot(p.vx,p.vz)<peak*.8)flare++
    if(world('br').loot.some(site=>distance(site,p)<20))nearby++
  }
  assert.ok(arrivals.size>=90,'only '+arrivals.size+' distinct landings')
  // Evaluate per flight: a few short routes must not be hidden by long
  // cross-island outliers, nor should an artificial detour pass on its own.
  for(const [metric,n] of Object.entries({cruise,approach,continuous,flare,nearby})){
    assert.ok(n>=91,metric+' passed for only '+n+'/'+bots.length+' pilots')
  }
})

test('a squad follows a human jump but glides into separate spots even when the leader drops straight down',()=>{
  const s=createGame({mode:'br',teamSize:4,bots:true,difficulty:'normal',seed:771},
    [{id:'lead',team:0,name:'Pilot'},{id:'other',team:1,name:'Observer'}])
  // One idle opponent keeps the match live without interrupting the descent.
  s.players=s.players.filter(p=>!p.bot||p.team===0)
  s.phase='playing'
  s.time=0
  const [lead]=s.players,bots=s.players.filter(p=>p.bot)
  assert.equal(bots.length,3)
  const opened=new Map<string,Point>(),landed=new Map<string,Point>()
  for(let tick=1;tick<=35*NETWORK_HZ&&landed.size<4;tick++){
    const input=neutral()
    if(tick===9*NETWORK_HZ)input.actions.push('jump')
    step(s,{lead:input},dt)
    for(const p of bots){
      if(tick<9*NETWORK_HZ)assert.equal(p.motion,'plane')
      if(tick===9*NETWORK_HZ)assert.equal(p.motion,'fall')
    }
    for(const p of [lead,...bots]){
      if(p.motion==='chute'&&p.deploy===1&&!opened.has(p.id))opened.set(p.id,{x:p.x,z:p.z})
      if(p.motion==='ground'&&!landed.has(p.id))landed.set(p.id,{x:p.x,z:p.z})
    }
  }
  assert.equal(landed.size,4)
  const target=landed.get(lead.id)!
  assert.ok(distance(opened.get(lead.id)!,target)<1)
  for(const p of bots){
    const end=landed.get(p.id)!
    assert.ok(distance(opened.get(p.id)!,end)>8,p.id)
    assert.ok(distance(end,target)<18,p.id)
    for(const [id,spot] of landed)if(id!==p.id)assert.ok(distance(end,spot)>2)
  }
})
