import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fleet,seatPose,vehicleTypes,type VehicleType} from '@rift/game'
import {cabinView} from '../src/scene/rides.js'
import {variantFrame,variantDistant,variantLights} from '../src/scene/vehicleBodies.js'
import {roverFrame,roverDistant,roverLights} from '../src/scene/utilityBody.js'

const material=new T.MeshBasicMaterial({side:T.DoubleSide})
const frame=(kind:VehicleType)=>(kind==='rover'?roverFrame():variantFrame(kind)).mesh(material)
const distant=(kind:VehicleType)=>(kind==='rover'?roverDistant():variantDistant(kind)).mesh(material)

test('opaque bodies leave the shared seats and default cabin sightlines clear',()=>{
  for(const kind of vehicleTypes){
    const body=frame(kind)
    for(let seat=0;seat<fleet[kind].seats;seat++){
      const {eyeX,eyeY,forward}=seatPose(seat,false,0)
      const eye=new T.Vector3(eyeX,eyeY,-forward)
      const ray=new T.Raycaster(cabinView(seat),new T.Vector3(0,seat<2?-.11:0,-1).normalize(),0,4)
      assert.equal(ray.intersectObject(body).length,0,kind+' seat '+seat)
      ray.set(eye,new T.Vector3(0,1,0))
      ray.far=.115
      assert.equal(ray.intersectObject(body).length,0,kind+' headroom '+seat)
    }
  }
})

test('close and distant silhouettes fit the existing wheelbase, with front and rear lights facing the right way',()=>{
  for(const kind of vehicleTypes){
    const shell=frame(kind),lod=distant(kind)
    assert.ok(lod.geometry.index!.count/3<=480,kind+' distant budget')
    assert.ok(shell.geometry.index!.count/3<10000,kind+' shell budget')
    for(const mesh of [shell,lod]){
      const {min,max}=new T.Box3().setFromObject(mesh)
      assert.ok(min.x>=-1.14&&max.x<=1.14&&max.x-min.x>1.45,kind)
      assert.ok(min.z>=-2.19&&min.z<-1.89&&max.z>1.89&&max.z<=2.19,kind)
      assert.ok(min.y>=-.01&&max.y>=1.64&&max.y<2,kind)
      for(const key of ['position','normal'])assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite))
    }
    const {position,color}=(kind==='rover'?roverLights():variantLights(kind)).mesh(material).geometry.attributes
    let front=false,rear=false
    for(let i=0;i<position.count;i++){
      if(position.getZ(i)<0){front=true;assert.ok(color.getY(i)>.5)}
      else {rear=true;assert.ok(color.getY(i)<.1)}
    }
    assert.ok(front&&rear)
  }
})

test('open cage keeps the roof and front wheel wells open across the LOD transition',()=>{
  const above=new T.Vector3(0,-1,0)
  for(const mesh of [frame('buggy'),distant('buggy')]){
    for(const side of [-1,1]){
      // In the distant mesh the headrests and wheels are in the same batch.
      // Check the space above them rather than raycasting into the seat.
      for(const [x,z,limit] of [[.44,-.241,1.54],[.85,-1.31,.93]]){
        const ray=new T.Raycaster(new T.Vector3(side*x,2.12,z),above,0,2.12-limit)
        assert.equal(ray.intersectObject(mesh).length,0)
      }
    }
  }
})
