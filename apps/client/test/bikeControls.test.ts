import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,fleet,NETWORK_HZ,predict,step,terrainRoadHeight,type Car} from '@rift/game'
import {ride} from '../../../packages/game/src/movement.js'
import {parseInput} from '../../server/src/validation.js'
import {assign,Controls,preferences} from '../src/controls.js'

const dt=1/NETWORK_HZ
function lane(){
  const s=createGame({mode:'training',seed:13,difficulty:'normal',bots:false,teamSize:1},
    [{id:'p',team:0,name:'Cyclist'}])
  const p=s.players[0],keys=new Controls(preferences())
  const c:Car={kind:'bike',id:'bike:1',x:29,z:34,y:terrainRoadHeight(s,29,34),yaw:0,speed:0,hp:fleet.bike.hp}
  s.cars=[c]
  assert.ok(ride(s,p,c,0))
  keys.player=()=>p
  keys.vehicle=()=>c
  keys.follow(c,dt)
  const key=(code:string,down=true)=>keys.route(code,down,s.time*1000)
  const tick=()=>{
    const input=keys.sample(false,s.time*1000)
    const wire=parseInput(JSON.parse(JSON.stringify(input)))
    assert.ok(wire)
    const local=structuredClone(p),replay=predict(s,local,input,dt)
    step(s,{p:wire},dt)
    assert.deepEqual(replay,c)
    assert.deepEqual([local.x,local.y,local.z],[p.x,p.y,p.z])
    return wire
  }
  return {keys,c,key,tick}
}

test('Space is one bike jump, independent of custom jump and brake keys, with no edge left after dismount',()=>{
  const {keys,c,key,tick}=lane()
  key('Space')
  assert.ok(!keys.on('brake'))
  const input=tick()
  assert.deepEqual(input.actions,['jump'])
  assert.ok(!input.brake&&c.airborne)
  for(let n=0;n<46;n++)assert.ok(!tick().actions.includes('jump'))
  assert.ok(!c.airborne&&!c.bikeHop)
  key('Space',false)
  assign(keys.prefs,'jump',0,'KeyU')
  key('Space')
  assert.ok(tick().brake&&!c.airborne)
  key('Space',false)
  key('KeyU')
  assert.deepEqual(tick().actions,['jump'])
  assert.ok(c.airborne)
  key('KeyU',false)
  key('KeyU')
  keys.follow(undefined,dt)
  assert.ok(!keys.sample(false).actions.includes('jump'))
})

test('ordinary vehicle Space still brakes and bicycle touch jump and brake are separate',()=>{
  const {keys,c,key,tick}=lane()
  keys.follow({...c,kind:'rover',id:'rover:2'},dt)
  key('Space')
  const sample=keys.sample(false)
  assert.ok(sample.brake&&!sample.actions.includes('jump'))
  key('Space',false)
  keys.follow(c,dt)
  key('touch:brake')
  assert.ok(tick().brake&&!c.airborne)
  key('touch:brake',false)
  key('touch:jump');key('touch:vault')
  const touch=tick()
  assert.ok(!touch.brake&&c.airborne)
  assert.deepEqual(touch.actions,['jump'])
})

test('manual W strokes outrun a held key within the speed cap; S wins over W without reversing',()=>{
  const rideLane=(tapping:boolean)=>{
    const {c,key,tick}=lane()
    key('KeyW')
    for(let n=0;n<190;n++){
      if(c.z<10)c.z=34
      if(tapping&&n%3===0&&n>0)key('KeyW',n%6===0)
      tick()
      assert.ok(c.speed<=fleet.bike.max)
    }
    const top=c.speed
    key('KeyW')
    key('KeyS')
    assert.equal(tick().moveZ,-1)
    assert.ok(c.speed<top)
    for(let n=0;n<60;n++)tick()
    assert.equal(c.speed,0)
    return top
  }
  const held=rideLane(false),tapped=rideLane(true)
  assert.equal(held,fleet.bike.cruise)
  assert.ok(tapped>held+2)
})
