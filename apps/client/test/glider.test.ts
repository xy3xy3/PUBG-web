import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fleet,type Car} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {cabinView,cabin} from '../src/scene/rides.js'
import {variantFrame,variantDistant,variantLights} from '../src/scene/vehicleBodies.js'
import {sailRotor} from '../src/scene/skySail.js'
import {vehicleMeters} from '../src/vehicleMeters.js'

const car:Car={kind:'glider',id:'sail',x:0,y:0,z:0,yaw:0,speed:0,hp:fleet.glider.hp,fuel:53}
test('keyboard and mobile lever holds bypass foot toggles, clear on release and only engage for pilots',()=>{
  const controls=new Controls(preferences())
  controls.route('touch:sprint',true)
  controls.follow(car,.1)
  assert.ok(controls.piloting&&!controls.movement().sprint)
  for(const [key,field] of [['ShiftLeft','sprint'],['ControlLeft','walk'],['touch:sprint','sprint'],['touch:walk','walk']] as const){
    controls.route(key,true)
    assert.ok(controls.movement()[field])
    assert.ok(!controls.movement(true)[field])
    controls.route(key,false)
    assert.ok(!controls.movement()[field])
  }
  controls.route('touch:sprint',true)
  controls.cancelTouch('sprint')
  assert.ok(!controls.movement().sprint)
  controls.follow(car,.1,1)
  assert.ok(!controls.piloting)
  controls.follow(undefined,.1)
  assert.ok(!controls.piloting)
})

test('both open seats have unobstructed views and a common wide sail silhouette at distance',()=>{
  const m=new T.MeshBasicMaterial({side:T.DoubleSide})
  const body=variantFrame('glider').mesh(m),cockpit=cabin('glider').mesh(m),lod=variantDistant('glider').mesh(m)
  assert.ok(lod.geometry.index!.count/3<480)
  for(const mesh of [body,lod]){
    const {min,max}=new T.Box3().setFromObject(mesh)
    assert.ok(max.x-min.x>7&&max.y>2.4&&max.y<2.6&&min.y>-.03)
  }
  for(const mesh of [body,cockpit,lod,sailRotor().mesh(m),variantLights('glider').mesh(m)]){
    for(const name of ['position','normal'])assert.ok(mesh.geometry.attributes[name].array.every(Number.isFinite))
  }
  for(let k=0;k<fleet.glider.seats;k++){
    const ray=new T.Raycaster(cabinView(k,'glider'),new T.Vector3(0,-.11,-1).normalize(),0,4)
    assert.equal(ray.intersectObjects([body,cockpit]).length,0,'seat '+k)
  }
  const html=vehicleMeters(car)
  assert.match(html,/53%/)
  assert.doesNotMatch(html,/tirePlan/)
})
