import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,ground,makeDelta,applyDelta,neutral,step,weapon,type Projectile} from '../src/index.js'
import {ordnance} from '../src/combat.js'
import {SMOKE_RADIUS,SMOKE_SECONDS,smokeHorizon} from '../src/smoke.js'

function fixture(span:number,hz=30){
  const s=createGame({mode:'training',seed:1,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'P',team:0}])
  // A stationary scene probe contacts the ground on the next update.
  const x=0,z=11,y=ground('training',x,z)+.1
  const q:Projectile={x,y,z,owner:'p',kind:'smoke',mistPod:true,mistStart:{x:span,y,z},vx:0,vy:-1,vz:0,time:8}
  s.projectiles=[q]
  const tick=(n=1)=>{for(let i=0;i<n;i++){s.time+=1/hz;ordnance(s,1/hz)}}
  const blocked=(offset=0)=>smokeHorizon(s,{x:-11,y:y+1.8,z:z+offset},{x:11,y:y+1.8,z:z+offset})<22
  return {s,q,tick,blocked}
}

test('the boundary is inclusive and uses the saved 3D origin, not elapsed time or actor position',()=>{
  for(const span of [9.99,10,10.01]){
    const {s,q,tick,blocked}=fixture(span)
    assert.ok(!blocked())
    s.players[0].x=span<10?22:0
    tick()
    assert.equal(blocked(),span>10)
    assert.equal(s.projectiles.length,Number(span<=10))
    assert.equal(s.areas.length,Number(span>10))
    assert.equal(s.events.filter(e=>e.kind==='mist').length,Number(span>10))
    assert.equal(q.landed===true,span<=10)
  }
  const {q,tick,blocked}=fixture(9)
  q.mistStart!.y+=7
  tick()
  assert.ok(blocked())
})

test('far mist covers immediately, expands in-place on a second cue, and preserves its existing clock and gaps',()=>{
  for(const hz of [20,30,60]){
    const {s,tick,blocked}=fixture(18,hz)
    tick()
    const cloud=s.areas[0]
    assert.equal(cloud.mist,'first')
    assert.equal(cloud.radius,SMOKE_RADIUS/2)
    assert.ok(blocked())
    assert.ok(!blocked(5))
    cloud.gaps=[{x:cloud.x,y:cloud.y+1.8,z:cloud.z,radius:1,clearUntil:5,expires:6}]
    const early=structuredClone(s)
    tick(3*hz-1)
    assert.equal(s.events.filter(e=>e.kind==='mist').length,1)
    assert.equal(cloud.radius,SMOKE_RADIUS/2)
    tick()
    assert.equal(s.events.filter(e=>e.kind==='mist').length,2)
    assert.equal(cloud.mist,'second')
    tick(.4*hz)
    assert.ok(cloud.radius>SMOKE_RADIUS/2&&cloud.radius<SMOKE_RADIUS)
    tick(.4*hz)
    assert.equal(cloud.radius,SMOKE_RADIUS)
    assert.ok(blocked(5))
    assert.equal(cloud.gaps?.length,1)
    assert.equal(s.areas.length,1)
    assert.equal(s.areas[0],cloud)
    assert.ok(Math.abs(cloud.time-(SMOKE_SECONDS-3.8-1/hz))<1e-6)
    const remote=applyDelta(early,JSON.parse(JSON.stringify(makeDelta(early,s))))
    assert.deepEqual(remote.areas,s.areas)
    assert.equal(remote.events.filter(e=>e.kind==='mist').length,2)
    tick(4*hz)
    assert.equal(s.events.filter(e=>e.kind==='mist').length,2)
  }
})

test('the ordinary game input path measures from release even if the player walks away',()=>{
  const {s}=fixture(0)
  s.projectiles=[]
  const p=s.players[0]
  p.slots[3]=weapon('mist')
  p.slot=3
  step(s,{p:{...neutral(),fire:true}},1/30)
  const original=s.projectiles[0].mistStart!
  for(let i=0;i<150&&s.projectiles.length;i++)step(s,{p:{...neutral(),moveZ:1}},1/30)
  const a=s.areas[0]
  assert.ok(a)
  assert.equal(a.mist,'first')
  assert.ok(Math.hypot(original.x-a.x,original.y-a.y,original.z-a.z)>10)
  assert.equal(a.radius,SMOKE_RADIUS/2)
  assert.equal(s.events.filter(e=>e.kind==='mist').length,1)
})

test('an untouched capsule never opens in mid-air; standard hand smoke retains its own cue and timing',()=>{
  const {s,q,tick}=fixture(20)
  q.time=.01
  q.y+=20
  tick()
  assert.ok(!s.projectiles.length&&!s.areas.length&&!s.events.length)
  const ordinary=fixture(0)
  delete ordinary.q.mistPod
  delete ordinary.q.mistStart
  ordinary.q.time=.5
  ordinary.tick(14)
  assert.equal(ordinary.s.areas.length,0)
  ordinary.tick()
  assert.equal(ordinary.s.areas[0].radius,SMOKE_RADIUS)
  assert.equal(ordinary.s.areas[0].mist,undefined)
  assert.equal(ordinary.s.events.filter(e=>e.kind==='blast').length,1)
  assert.equal(ordinary.s.events.filter(e=>e.kind==='mist').length,0)
})
