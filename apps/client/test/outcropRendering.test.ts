import test from 'node:test'
import assert from 'node:assert/strict'
import {InstancedMesh,MeshBasicMaterial,Scene,Vector3} from 'three'
import {Outcrops} from '../src/scene/outcrops.js'
import type {SiteMaterials} from '../src/scene/surfaces.js'

test('orbiting a stationary actor does not upload rock batches; movement still does',()=>{
  const scene=new Scene(),material=new MeshBasicMaterial()
  const rocks=new Outcrops(scene,[
    {id:'near',kind:'rock',x:8,y:0,z:-3,w:4,d:6,h:2},
    {id:'far',kind:'rock',x:89,y:0,z:11,w:4,d:6,h:2}
  ],{get:()=>material} as unknown as SiteMaterials)
  const initial={x:0,y:0,z:0},eye=new Vector3(0,2,3)
  rocks.update(eye,110,initial)
  const meshes=scene.children as InstancedMesh[]
  const versions=()=>meshes.map(m=>m.instanceMatrix.version)
  const first=versions()
  assert.equal(meshes.reduce((n,m)=>n+m.count,0),2)
  for(let i=0;i<72;i++){
    const theta=i*Math.PI/36
    rocks.update(eye.set(3*Math.sin(theta),2,3*Math.cos(theta)),110,initial)
  }
  assert.deepEqual(versions(),first)
  rocks.update(eye.set(12,2,3),110,{...initial,x:12})
  assert.notDeepEqual(versions(),first)
  const moved=versions()
  // Free flight / transport uses the actual camera instead of grounding
  // the high-altitude cache on an unrelated actor.
  rocks.update(eye.set(82,20,9),110)
  assert.notDeepEqual(versions(),moved)
  for(const m of meshes.filter(m=>m.count))
    assert.equal(m.instanceMatrix.updateRanges[0].count,m.count*16)
  rocks.update(eye,5)
  assert.equal(meshes.reduce((n,m)=>n+m.count,0),1)
  rocks.update(eye,110)
  assert.equal(meshes.reduce((n,m)=>n+m.count,0),2)
  rocks.update(eye.set(600,20,600),110)
  assert.ok(meshes.every(m=>m.count===0&&!m.visible))
  rocks.update(eye.set(82,20,9),110)
  assert.equal(meshes.reduce((n,m)=>n+m.count,0),2)
})
