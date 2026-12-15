import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,botInput,createGame,ground,guns,nearby,step,weapon,type Player} from '../src/index.js'
import {spawnLoot} from '../src/inventory.js'

const config={mode:'br',teamSize:1,bots:true,seed:771,difficulty:'normal'} as const
const human={id:'human',team:0,name:'Pilot'}
const dt=1/30

function fixture(){
  const s=createGame(config,[human])
  const [h,p]=s.players
  s.players=[h,p]
  s.loot=[]
  s.phase='playing'
  s.time=0
  Object.assign(h,{motion:'ground',x:200,z:-200,y:ground('br',200,-200)})
  Object.assign(p,{motion:'ground',x:0,z:4,y:ground('br',0,4),yaw:0})
  const drop=(x:number,id:string)=>spawnLoot(s,{x,z:4,y:ground('br',x,4)},id)
  const left=drop(-4,'pulse'),right=drop(6,'prism')
  function heading(now:number){
    s.time=now
    const i=botInput(s,p,dt)
    return Math.cos(i.yaw)*i.moveX+Math.sin(i.yaw)*i.moveZ
  }
  return {s,p,left,right,heading}
}

test('a missing or blocked stack does not strand a new arrival, and unseen supply cannot be granted',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,p,left,right,heading}=fixture()
  assert.ok(heading(0)<-.9)
  s.loot=s.loot.filter(l=>l!==left)
  assert.ok(heading(.1)>.9)
  assert.equal(p.slots.some(Boolean),false)
  for(let n=0;n<120&&!p.slots[1];n++)step(s,{},dt)
  assert.equal(p.slots[1]?.id,right.item)
  assert.ok(!s.loot.includes(right))
  const blocked=fixture()
  assert.ok(blocked.heading(0)<-.9)
  // Keep the actor stationary for two stuck checks, as at a sealed entrance.
  blocked.heading(.7)
  blocked.heading(1.4)
  assert.ok(blocked.heading(2.1)>.9)
  assert.equal(blocked.s.loot.length,2)
  assert.ok(blocked.p.slots.every(w=>!w))
})

test('an item moving within the list is still targeted, not the prior array slot',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,left,right,heading}=fixture()
  assert.ok(heading(0)<-.9)
  // A nearer item appears at the old index. Preserve the selected goal.
  s.loot.unshift({...right,id:'nearer',x:3})
  assert.ok(heading(.1)<-.9)
  // Another actor takes the goal and leaves a different item; length is unchanged.
  s.loot[s.loot.indexOf(left)]={...right,id:'replacement'}
  assert.ok(heading(.2)>.9)
})

test('stack checks preserve ties and only reuse visibility inside one query',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,p}=fixture(),h=s.players[0]
  const b=architecture('br')[0],door=b.parts.find(v=>v.kind==='door')!
  Object.assign(p,{x:door.x,y:door.y,z:door.z+b.front,yaw:b.front===1?0:Math.PI,slot:1})
  p.slots[1]=weapon('pulse')
  Object.assign(h,{x:door.x,y:door.y,z:door.z-b.front})
  s.loot=[]
  const first=spawnLoot(s,h,'drink')
  const second=spawnLoot(s,h,'bandage')
  spawnLoot(s,{...h,y:h.y+4},'med')
  const last=spawnLoot(s,h,'aid')
  assert.deepEqual(nearby(s,p),[])
  s.doors[door.id]=true
  assert.deepEqual(nearby(s,p),[first,second,last])
  s.loot.reverse()
  assert.deepEqual(nearby(s,p),[last,second,first])
  assert.equal(botInput(s,p,dt).aim,'shoulder')
  s.doors[door.id]=false
  assert.deepEqual(nearby(s,p),[])
  // The next input is before the periodic observation, but loses sight now.
  s.time+=dt
  assert.equal(botInput(s,p,dt).aim,'hip')
})

test('a human squad lead and a rally marker still override the independent drop plan',()=>{
  const s=createGame({...config,teamSize:2},[human])
  const [lead,bot]=s.players
  assert.equal(lead.team,bot.team)
  s.time=s.flight.duration-.01
  assert.ok(!botInput(s,bot,dt).actions.includes('jump'))
  lead.motion='fall'
  assert.ok(botInput(s,bot,dt).actions.includes('jump'))
  lead.motion='plane'
  s.markers[lead.id]={x:0,z:0}
  assert.ok(botInput(s,bot,dt).actions.includes('jump'))
})

test('independent BR arrivals spread across streets and collect nearby real drops',t=>{
  let seed:number=config.seed
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const s=createGame(config,[human])
  const bots=s.players.filter(p=>p.bot)
  const landed=new Map<Player,{x:number;z:number}>(),collected=new Set<Player>()
  assert.equal(bots.length,99)
  for(let n=0;n<1900&&s.time<55&&collected.size<bots.length;n++){
    step(s,{},dt)
    for(const p of bots){
      if(!landed.has(p)&&p.motion==='ground')landed.set(p,{x:p.x,z:p.z})
      if(collected.has(p))continue
      if(p.slots.slice(1,4).some(w=>w&&guns[w.id].mag&&guns[w.id].category!=='Utility')){
        assert.ok(landed.has(p))
        collected.add(p)
      }
    }
  }
  assert.equal(landed.size,bots.length)
  const spread=new Set([...landed.values()].map(p=>Math.round(p.x/90)+':'+Math.round(p.z/90)))
  assert.ok(spread.size>=6)
  assert.ok(collected.size>=74,'only '+collected.size+' obtained a real drop')
})
