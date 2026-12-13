import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fleet,type Car} from '@rift/game'
import {cabinView,cabin} from '../src/scene/rides.js'
import {variantFrame,variantDistant,variantLights} from '../src/scene/vehicleBodies.js'
import {vehicleMeters} from '../src/vehicleMeters.js'

test('motorboat: open sight lines from all seats, finite hull and distant budgets, fuel-only HUD',()=>{
  const m=new T.MeshBasicMaterial({side:T.DoubleSide})
  const body=variantFrame('boat').mesh(m),cockpit=cabin('boat').mesh(m),lod=variantDistant('boat').mesh(m)
  assert.ok(lod.geometry.index!.count/3<480)
  for(const mesh of [body,lod]){
    const {min,max}=new T.Box3().setFromObject(mesh)
    assert.ok(min.x>=-1.1&&max.x<=1.1&&min.z>=-2.2&&max.z<=2.2)
    assert.ok(min.y<.21&&max.y>.8)
  }
  for(const mesh of [body,cockpit,lod,variantLights('boat').mesh(m)]){
    for(const name of ['position','normal'])assert.ok(mesh.geometry.attributes[name].array.every(Number.isFinite))
  }
  for(let k=0;k<fleet.boat.seats;k++){
    const ray=new T.Raycaster(cabinView(k,'boat'),new T.Vector3(0,k<2?-.11:0,-1).normalize(),0,4)
    assert.equal(ray.intersectObjects([body,cockpit]).length,0,'seat '+k)
  }
  const html=vehicleMeters({kind:'boat',fuel:53} as Car)
  assert.match(html,/53%/)
  assert.doesNotMatch(html,/tirePlan/)
})
