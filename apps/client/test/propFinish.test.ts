import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import * as T from 'three'
import {MEDICINE_IDS} from '@rift/game'
import {supplies} from '../src/scene/supplies.js'
import {gearModel} from '../src/scene/gear.js'
import {PropFinish} from '../src/scene/propFinish.js'
import {kitModel} from '../src/scene/kitModels.js'

test('field finishes are baked once, reuse a small tiled map and leave the original silhouette intact',()=>{
  const finish=new PropFinish()
  const fixture=kitModel('pulse',[],false)
  const original=fixture.mesh(new T.MeshBasicMaterial())
  const coated=finish.mesh(fixture)
  const vest=finish.mesh(gearModel('armor3'),true)
  const helmet=finish.mesh(gearModel('helmet1'))
  assert.deepEqual(coated.geometry.attributes.position.array,original.geometry.attributes.position.array)
  assert.deepEqual(coated.geometry.index!.array,original.geometry.index!.array)
  assert.notDeepEqual(coated.geometry.attributes.color.array,original.geometry.attributes.color.array)
  assert.equal(helmet.material,coated.material)
  assert.equal(helmet.material.map,vest.material.map)
  assert.equal(vest.material.map!.image.width,256)
  assert.ok(vest.material.map!.generateMipmaps)
  assert.ok(vest.material.roughness>helmet.material.roughness)
  let released=0
  vest.material.map!.addEventListener('dispose',()=>released++)
  finish.dispose()
  assert.equal(released,1)
  for(const mesh of [original,coated,vest,helmet])mesh.geometry.dispose()
  original.material.dispose()
})

test('all nine wearable tiers stay within the original combined geometry budget',()=>{
  const finish=new PropFinish()
  let triangles=0
  for(const type of ['helmet','armor','pack'])for(let n=1;n<=3;n++){
    const mesh=finish.mesh(gearModel(type+n),type!=='helmet')
    assert.equal(mesh.geometry.groups.length,0)
    assert.ok(mesh.geometry.attributes.color.array.every(Number.isFinite))
    assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite))
    triangles+=mesh.geometry.index!.count/3
    mesh.geometry.dispose()
  }
  assert.ok(triangles<=28236)
  finish.dispose()
})

test('six medicines have distinct silhouettes, compact ground meshes and stable origins',()=>{
  const finish=new PropFinish(),shapes=new Set<string>()
  for(const id of [...MEDICINE_IDS,'air','crate','mod','ammo','fuel']){
    const mesh=finish.mesh(supplies(id))
    const g=mesh.geometry,box=g.boundingBox!
    assert.ok(box.min.y>=-.001&&box.min.y<.025,id)
    assert.equal(g.groups.length,0,id)
    const budget=id==='air'?1272:id==='crate'?1200:id==='fuel'?450:300
    assert.ok(g.index!.count/3<=budget,id)
    const size=box.getSize(new T.Vector3())
    shapes.add(size.toArray().map(v=>v.toFixed(3)).join(':'))
    g.dispose()
  }
  assert.equal(shapes.size,MEDICINE_IDS.length+5)
  finish.dispose()
})
