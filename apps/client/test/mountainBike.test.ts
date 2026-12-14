import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bikeShape,fleet,type Car} from '@rift/game'
import type {Fleet} from '../src/scene/fleet.js'
import type {Batch} from '../src/scene/geometry.js'
import {cycleLeg,CycleRig,cycleWheel} from '../src/scene/mountainBike.js'
import {variantFrame,variantDistant,variantLights} from '../src/scene/vehicleBodies.js'
import {cabin,cabinLook,cabinView} from '../src/scene/rides.js'
import {vehicleMeters} from '../src/vehicleMeters.js'

const material=new T.MeshBasicMaterial({side:T.DoubleSide})
const bike:Car={kind:'bike',id:'bike:1',x:0,y:0,z:0,yaw:0,speed:0,hp:fleet.bike.hp}

test('a narrow mountain bike at both LODs, with its own unobstructed view and no dashboard',()=>{
  const frame=variantFrame('bike'),bars=cabin('bike'),distant=variantDistant('bike'),reflectors=variantLights('bike')
  const origin=cabinView(0,'bike'),look=cabinLook(bike,0,0,0)
  const horizon=new T.Raycaster(origin,new T.Vector3(0,Math.sin(look.pitch),-Math.cos(look.pitch)))
  for(const geometry of [frame,bars,distant,reflectors,cycleWheel()]){
    assert.ok(geometry.vertexCount>0)
    const mesh=geometry.mesh(material)
    assert.equal(horizon.intersectObject(mesh).length,0)
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    const bounds=new T.Box3().setFromObject(mesh)
    assert.ok(bounds.max.x<=bikeShape.halfWidth&&bounds.min.x>=-bikeShape.halfWidth)
    assert.ok(bounds.max.z<=bikeShape.halfLength&&bounds.min.z>=-bikeShape.halfLength)
    assert.ok(bounds.max.y<=bikeShape.height)
  }
  assert.ok(distant.vertexCount<frame.vertexCount)
  assert.equal(vehicleMeters(bike),'')
  assert.match(vehicleMeters({...bike,kind:'rover'}),/fuelMeter/)
})

test('the ankle stays on its pedal; both leg lengths stay constant around the full crank',()=>{
  for(let n=0;n<48;n++){
    const phase=n*Math.PI/24
    const {y,z,kneeY,kneeZ}=cycleLeg(phase)
    const opposite=cycleLeg(phase+Math.PI)
    assert.ok(Math.abs(Math.hypot(kneeY-.91,kneeZ-.14)-.42)<1e-6)
    assert.ok(Math.abs(Math.hypot(kneeY-y-.055,kneeZ-z)-.42)<1e-6)
    assert.ok(kneeZ<z)
    assert.ok(Math.abs((y+opposite.y)/2-.325)<1e-6)
    assert.ok(Math.abs((z+opposite.z)/2+.01)<1e-6)
  }
})

test('two wheels rotate together; only the front steers, and the pedals stop while coasting',()=>{
  const models=new Map<string,T.Mesh[]>()
  const assets={get(key:string,build:()=>Batch){
    const mesh=build().mesh(material)
    models.set(key,[...models.get(key)??[],mesh])
    return mesh
  }} as unknown as Fleet
  const root=new T.Group(),rig=new CycleRig(root,assets)
  const [front,rear]=models.get('cycle:wheel')!
  const [left,right]=models.get('cycle:boot')!,pedals=models.get('cycle:pedal')!
  assert.equal(models.get('cycle:wheel')!.length,2)
  assert.equal(front.position.z,-bikeShape.hub)
  assert.equal(rear.position.z,bikeShape.hub)
  assert.equal(left.parent!.visible,false)
  rig.update({speed:6,steer:.23,pedaling:true},.1,true)
  assert.notEqual(front.rotation.x,0)
  assert.equal(front.rotation.x,rear.rotation.x)
  assert.notEqual(front.rotation.y,0)
  assert.equal(rear.rotation.y,0)
  assert.equal(left.parent!.visible,true)
  assert.deepEqual(left.position,pedals[0].position)
  assert.deepEqual(right.position,pedals[1].position)
  const stroke=left.position.clone()
  rig.update({speed:8,pedaling:false,boosting:true},.1,true)
  assert.notDeepEqual(left.position,stroke)
  const before=left.position.clone(),angle=rear.rotation.x
  rig.update({speed:8,pedaling:true,airborne:true},.1,true)
  assert.deepEqual(left.position,before)
  rig.update({speed:4,steer:0,pedaling:false},.2,false)
  assert.equal(left.parent!.visible,false)
  assert.notEqual(rear.rotation.x,angle)
  assert.deepEqual(pedals[0].position,before)
  assert.equal(pedals[0].parent,root)
})
