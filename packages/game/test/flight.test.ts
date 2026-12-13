import test from 'node:test'
import assert from 'node:assert/strict'
import {aircraftAt,closestPass,createGame,flightPlan,ground,neutral,step} from '../src/index.js'

test('drop routes vary, cross the island, and have deterministic dry endpoints',()=>{
  const headings=new Set<number>()
  for(let seed=0;seed<100;seed++){
    const plan=flightPlan(seed)
    assert.deepEqual(plan,flightPlan(seed))
    headings.add(Math.floor(plan.yaw*4))
    assert.equal(closestPass(plan,plan.start),0)
    assert.equal(closestPass(plan,plan.end),plan.duration)
    assert.ok(Math.abs(closestPass(plan,{x:0,z:0})-plan.duration/2)<1e-6)
    const mid=aircraftAt(plan,plan.duration/2)
    assert.ok(Math.hypot(mid.x,mid.z)<=50.001)
    for(const q of [plan.start,plan.end])assert.ok(ground('br',q.x,q.z)>0)
  }
  assert.ok(headings.size>=24)
})

test('freefall inherits the transport heading and late jumpers get ejected',()=>{
  for(const seed of [2,5,13,37]){
    const s=createGame({mode:'br',seed,teamSize:1,bots:false,difficulty:'normal'},
      [{id:'a',name:'One',team:0},{id:'b',name:'Two',team:1}])
    s.time=8
    s.phase='playing'
    step(s,{a:{...neutral(),actions:['jump']}},1/30)
    const [a,b]=s.players
    assert.equal(a.motion,'fall')
    assert.ok(Math.abs(Math.atan2(a.vx,-a.vz)-Math.atan2(s.flight.end.x-s.flight.start.x,s.flight.start.z-s.flight.end.z))<1e-5)
    assert.equal(b.motion,'plane')
    assert.equal(b.x,s.plane.x)
    assert.equal(b.z,s.plane.z)
    s.time=s.flight.duration
    step(s,{},1/30)
    assert.equal(b.motion,'fall')
  }
})

test('invalid markers never overwrite valid pins and elimination clears them',()=>{
  const s=createGame({mode:'training',seed:13,teamSize:1,bots:false,difficulty:'normal'},[{id:'a',name:'One',team:0}])
  const pin={x:15,z:-12}
  for(const point of [pin,{x:NaN,z:1},{x:1,z:-950}]){
    step(s,{a:{...neutral(),waypoint:point}},1/30)
    assert.deepEqual(s.markers.a,pin)
  }
  s.players[0].alive=false
  step(s,{},1/30)
  assert.deepEqual(s.markers,{})
})
