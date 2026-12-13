import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,fits,guns,hasSidearm,items,makeDelta,neutral,predict,step,validSetup,weapon,weight,zoomRange,type Input} from '../src/index.js'
import {command,take} from '../src/inventory.js'
import {SMOKE_RADIUS,SMOKE_SECONDS} from '../src/smoke.js'

const dt=1/30
function scene(){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:42},[
    {id:'p',team:0,name:'P'},{id:'v',team:1,name:'V'}])
  const p=s.players[0]
  const tick=(i:Partial<Input>={})=>step(s,{p:{...neutral(),...i}},dt)
  const advance=(n:number)=>{for(let i=0;i<n;i++)tick()}
  const drop=s.loot.find(l=>l.item==='mist')!
  const pod=s.loot.find(l=>l.item==='mistPod')!
  p.bag={smoke:2,spark:9}
  return {s,p,drop,pod,tick,advance}
}

test('paired mist supplies use the utility slot and a dedicated reserve, never throwables or a preset',()=>{
  const {s,p,drop,pod}=scene()
  assert.deepEqual([drop.x,drop.y,drop.z],[pod.x,pod.y,pod.z])
  assert.equal(validSetup('mist',[]),false)
  assert.ok(!take(s,p,drop,1,1))
  assert.ok(take(s,p,drop,1,3))
  assert.equal(p.slot,3)
  assert.equal(hasSidearm(p),false)
  const w=p.slots[3]!
  assert.equal(w.id,'mist')
  assert.equal(w.ammo,1)
  assert.equal(zoomRange(w),undefined)
  assert.ok(Object.keys(items).every(id=>!fits(w,id)))
  assert.deepEqual(weapon('mist',['dot']).mods,[])
  const mass=weight(p)
  assert.ok(take(s,p,pod,2))
  assert.equal(p.bag.mistPod,2)
  assert.equal(weight(p)-mass,2*items.mistPod.weight)
  assert.equal(pod.count,1)
  w.ammo=0
  command(s,p,{op:'drop',id:'mist',slot:3})
  const held=s.loot.find(l=>l.item==='mist')!
  assert.equal(take(s,p,{...held,weapon:{...w,ammo:4}}),false)
  assert.ok(take(s,p,held))
  assert.equal(p.slots[3]?.ammo,0)
})

test('a predicted charge cannot double-spawn; a near capsule waits three seconds after contact, not after release',()=>{
  const {s,p,drop,tick}=scene()
  const victim=s.players[1]
  p.slot=3
  p.slots[3]=weapon(drop.item)
  p.throwable='flash'
  p.lowToss=true
  const before=structuredClone(s),local=structuredClone(p)
  const input={...neutral(),fire:true,pitch:-.85}
  predict(s,local,input,dt)
  assert.equal(local.slots[3]?.ammo,0)
  assert.equal(s.projectiles.length,0)
  tick(input)
  assert.equal(s.projectiles.length,1)
  assert.equal(s.projectiles[0].kind,'smoke')
  assert.ok(s.projectiles[0].mistPod)
  const remote=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.ok(remote.projectiles[0].mistPod)
  assert.deepEqual(remote.projectiles[0].mistStart,s.projectiles[0].mistStart)
  assert.notEqual(s.projectiles[0].mistStart?.z,s.projectiles[0].z)
  assert.equal(remote.players[0].slots[3]?.ammo,0)
  assert.equal(p.bag.smoke,2)
  assert.equal(p.throwable,'flash')
  assert.equal(p.lowToss,true)
  assert.equal(p.chain,0)
  assert.equal(guns.mist.damage,0)
  // Two players overlap the opening cloud. No hit, scoring, or crater.
  p.protection=victim.protection=0
  Object.assign(victim,{x:p.x,y:p.y,z:p.z-1})
  const hp=[p.hp,victim.hp],craters=s.terrainCuts
  for(let i=0;i<30&&!s.projectiles[0]?.landed;i++)tick({fire:true})
  const waiting=structuredClone(s)
  const stopped=waiting.projectiles[0]
  assert.equal(stopped.landed,true)
  assert.equal(stopped.time,3)
  assert.ok(!s.areas.length)
  assert.deepEqual([stopped.vx,stopped.vy,stopped.vz],[0,0,0])
  // Moving the owner away must not turn the first contact into a far one.
  p.x+=13
  for(let i=0;i<89;i++)tick({fire:true})
  assert.equal(s.areas.length,0)
  assert.equal(s.projectiles[0].z,stopped.z)
  assert.ok(!s.events.some(e=>['shot','hit','impact','bounce','blast','mist'].includes(e.kind)))
  tick()
  assert.deepEqual([p.hp,victim.hp],hp)
  assert.equal(s.terrainCuts,craters)
  assert.equal(s.projectiles.length,0)
  assert.equal(s.areas.length,1)
  const area=s.areas[0]
  assert.equal(area.kind,'smoke')
  assert.equal(area.owner,p.id)
  assert.equal(area.mist,'near')
  assert.ok(area.radius>0&&area.radius<SMOKE_RADIUS)
  const resumed=applyDelta(waiting,JSON.parse(JSON.stringify(makeDelta(waiting,s))))
  assert.deepEqual(resumed.areas,s.areas)
  assert.deepEqual(resumed.projectiles,[])
  assert.ok(Math.abs(area.time-(SMOKE_SECONDS-dt))<1e-6)
  const first=area.radius
  for(let i=0;i<12;i++)tick()
  assert.ok(area.radius>first&&area.radius<SMOKE_RADIUS)
  for(let i=0;i<12;i++)tick()
  assert.equal(area.radius,SMOKE_RADIUS)
  assert.ok(Math.hypot(area.x-victim.x,area.z-victim.z)<area.radius)
  assert.equal(s.events.filter(e=>e.kind==='mist').length,1)
})

test('only completing the refill spends a capsule; cancellation and an empty reserve spend nothing',()=>{
  const {p,tick,advance}=scene()
  p.slot=3
  const w=p.slots[3]=weapon('mist')
  w.ammo=0
  tick({actions:['reload']})
  assert.deepEqual([p.task,p.bag],[null,{smoke:2,spark:9}])
  p.bag.mistPod=2
  tick({actions:['reload']})
  assert.equal(p.task?.kind,'reload')
  advance(10)
  tick({actions:['cancel']})
  assert.deepEqual([w.ammo,p.bag.mistPod],[0,2])
  tick({actions:['reload']})
  const ticks=Math.ceil(guns.mist.reload/dt)
  advance(ticks-1)
  assert.deepEqual([w.ammo,p.bag.mistPod],[0,2])
  tick()
  assert.deepEqual([w.ammo,p.bag.mistPod],[1,1])
  tick({actions:['reload']})
  assert.equal(p.task,null)
  assert.equal(p.bag.smoke,2)
})
