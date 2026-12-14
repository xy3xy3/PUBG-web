import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,predict,step} from '@rift/game'
import {ride} from '../../../packages/game/src/movement.js'
import {Controls,assign,parsePrefs,preferences} from '../src/controls.js'

function fixture(){
  const s=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Player',team:0}])
  const p=s.players[0],c=new Controls(preferences()),car=s.cars[0]
  c.player=()=>p
  const map=(code:string,down:boolean)=>c.route(code,down,performance.now(),code,true)
  return {s,p,c,car,map}
}

test('tactical overlay preserves keyboard navigation but discards combat and focus loss clears every hold',()=>{
  const {c,map}=fixture()
  assign(c.prefs,'forward',0,'KeyL')
  assert.ok(c.mapKey('KeyL')&&!c.mapKey('KeyW'))
  for(const code of ['KeyL','ShiftLeft','Mouse0','Mouse2','KeyR','KeyE'])c.route(code,true)
  c.clear(true,'map')
  const i=c.sample('map')
  assert.equal(i.moveZ,1)
  assert.ok(i.sprint&&!i.fire&&!i.lean)
  assert.equal(i.aim,'hip')
  assert.deepEqual(i.actions,[])
  map('Space',true)
  map('KeyL',false)
  map('KeyA',true)
  assert.equal(c.movement('map').moveZ,0)
  assert.equal(c.movement('map').moveX,-1)
  assert.deepEqual(c.sample().actions,[])
  assert.equal(c.sample().moveX,-1)
  c.route('KeyA',false)
  assert.equal(c.sample().moveX,0)
  map('KeyD',true)
  c.clear()
  assert.equal(c.sample('map').moveX,0)
  assert.equal(c.sample().sprint,false)
})

test('map throttle, steering, foot brake and handbrake replay on both the client and server',()=>{
  const {s,p,c,car,map}=fixture()
  assert.ok(ride(s,p,car,0))
  c.follow(car,1/30)
  const advance=(n=1)=>{
    for(let j=0;j<n;j++){
      const i=c.sample('map')
      const preview=predict(s,structuredClone(p),i,1/30)
      step(s,{p:i},1/30)
      assert.deepEqual(preview,car)
    }
  }
  c.route('KeyW',true)
  step(s,{p:c.sample()},1/30)
  const v=car.speed
  c.clear(true,'map')
  advance(6)
  assert.ok(car.speed>v)
  const rolling=car.speed
  map('KeyW',false)
  advance()
  assert.ok(car.speed<rolling)
  for(const [code,value] of [['KeyA',-1],['KeyD',1]] as const){
    map(code,true)
    assert.equal(c.movement('map').moveX,value)
    map(code,false)
  }
  map('KeyS',true)
  assert.equal(c.movement('map').moveZ,-1)
  map('KeyS',false)
  map('Space',true)
  advance(6)
  assert.equal(car.speed,0)
  map('Space',false)
  map('KeyJ',true)
  advance()
  assert.ok(car.handbrake)
  map('KeyZ',true)
  advance()
  assert.ok(car.engineOff)
  assert.deepEqual(c.sample('map').actions,[])
  c.clear()
  assert.ok(!c.movement('map').brake)
})

test('middle click carries the current look and rapid waypoint inputs are delivered exactly once in order',()=>{
  const {c}=fixture()
  c.yaw=.76
  c.pitch=-.34
  c.route('Mouse1',true)
  c.route('Mouse1',false)
  const first=c.sample()
  assert.deepEqual(first.tactical,{op:'ping'})
  assert.equal(first.yaw,.76)
  assert.equal(first.pitch,-.34)
  assert.equal(first.fire,false)
  assert.equal(c.sample().tactical,undefined)
  c.clear(true,'map')
  c.tactical={op:'marker',x:1,z:2}
  c.tactical={op:'waypoint',x:3,z:4}
  c.tactical={op:'clear'}
  assert.deepEqual(c.sample('map').tactical,{op:'marker',x:1,z:2})
  assert.deepEqual(c.sample('map').tactical,{op:'waypoint',x:3,z:4})
  assert.deepEqual(c.sample().tactical,{op:'clear'})
  assert.equal(c.sample().tactical,undefined)
  c.tactical={op:'clear'}
  c.clear()
  assert.equal(c.sample().tactical,undefined)
})

test('N can be shared across minimap and observer contexts without breaking old key maps',()=>{
  const prefs=preferences()
  const {expandMap,ping,...legacy}=prefs.bind
  const restored=parsePrefs(JSON.stringify({bind:legacy}))
  assert.deepEqual(restored.bind.expandMap,expandMap)
  assert.deepEqual(restored.bind.ping,ping)
  assert.equal(restored.bind.next.keys[0],'KeyN')
  assign(restored,'expandMap',0,'KeyL')
  assert.equal(restored.bind.next.keys[0],'KeyN')
  assign(restored,'ping',0,'Mouse4')
  assert.deepEqual(parsePrefs(JSON.stringify(restored)).bind,restored.bind)
})

test('a remapped pointer throttle does not stick when the map captures mouseup',()=>{
  const {c}=fixture()
  assign(c.prefs,'forward',1,'Mouse1')
  c.route('Mouse1',true)
  assert.equal(c.sample().moveZ,1)
  c.clear(true,'map')
  assert.equal(c.sample('map').moveZ,0)
  c.route('KeyW',true)
  c.route('Mouse1',true)
  c.clear(true,'map')
  assert.equal(c.sample('map').moveZ,1)
  c.route('KeyW',false)
  assert.equal(c.sample().moveZ,0)
})
