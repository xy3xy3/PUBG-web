import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fleet,motoShape,type Car} from '@rift/game'
import {cabinView,cabin} from '../src/scene/rides.js'
import {variantFrame,variantDistant,variantLights} from '../src/scene/vehicleBodies.js'
import {motoWheel} from '../src/scene/mesa.js'
import {vehicleMeters} from '../src/vehicleMeters.js'

test('the two-wheeler fits the narrow contact hull at both LODs and has two clear seats',()=>{
  const m=new T.MeshBasicMaterial({side:T.DoubleSide})
  const frame=variantFrame('motorcycle').mesh(m),pad=cabin('motorcycle').mesh(m)
  const lod=variantDistant('motorcycle').mesh(m),lamp=variantLights('motorcycle').mesh(m)
  assert.ok(lod.geometry.index!.count/3<480)
  const wheels=[-1,1].map(sign=>{
    const w=motoWheel().mesh(m)
    w.position.set(0,motoShape.radius,motoShape.hub*sign)
    return w
  })
  const close=new T.Group().add(frame,pad,lamp,...wheels)
  for(const part of [close,lod]){
    const {min,max}=new T.Box3().setFromObject(part)
    assert.ok(min.y>-.015&&min.y<.015&&max.y>1&&max.y<1.18)
    assert.ok(Math.max(-min.x,max.x)<.44&&Math.max(-min.z,max.z)<motoShape.halfLength)
  }
  for(const mesh of [frame,pad,lod,...wheels,lamp]){
    for(const name of ['position','normal'])assert.ok(mesh.geometry.attributes[name].array.every(Number.isFinite))
  }
  for(let k=0;k<fleet.motorcycle.seats;k++){
    const ray=new T.Raycaster(cabinView(k,'motorcycle'),new T.Vector3(0,-.11,-1).normalize(),0,4)
    assert.equal(ray.intersectObject(close).length,0,'seat '+k)
  }
  const html=vehicleMeters({kind:'motorcycle',fuel:47} as Car)
  assert.match(html,/47%/)
  assert.doesNotMatch(html,/tirePlan/)
})
