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

test('a single cached prop separates dull shells from polished accents without splitting the draw',()=>{
  const finish=new PropFinish(),batch=kitModel('pulse',[],false)
  const prop=finish.mesh(batch),lining=finish.mesh(batch,true)
  const mask=prop.geometry.attributes.kitFinish
  const cloth=lining.geometry.attributes.kitFinish
  assert.equal(mask.count,prop.geometry.attributes.position.count)
  assert.equal(mask.normalized,true)
  const tint=prop.geometry.attributes.color
  assert.equal(tint.normalized,true)
  assert.ok(tint.array.byteLength+mask.array.byteLength<=12*mask.count)
  assert.equal(prop.geometry.groups.length,0)
  let matte=0,polished=0,paint=0
  for(let i=0;i<mask.count;i++){
    const rough=mask.getX(i),metal=mask.getY(i)
    if(rough>.7&&metal<.05)matte++
    if(rough<.4&&metal>.65)polished++
    if(mask.getZ(i)===1&&metal>.1&&metal<.5)paint++
    assert.equal(mask.getW(i),0)
    assert.equal(cloth.getW(i),1)
    assert.equal(cloth.getY(i),0)
    assert.ok(cloth.getX(i)>.8)
  }
  assert.ok(matte>0&&polished>0&&paint>0)
  assert.equal(prop.clone().geometry.attributes.kitFinish,mask)
  assert.equal(prop.material.customProgramCacheKey(),lining.material.customProgramCacheKey())
  assert.equal(prop.material.map,lining.material.map)
  prop.geometry.dispose()
  lining.geometry.dispose()
  finish.dispose()
})

test('patina uses the spare alpha channel for runoff, not for cutouts or a second texture pass',()=>{
  const finish=new PropFinish(),mesh=finish.mesh(gearModel('helmet2'))
  const mat=mesh.material,map=mat.map as T.DataTexture
  const drops=map.image.data as Uint8Array
  assert.ok(drops.some((v,i)=>i%4===3&&v>140))
  assert.ok(drops.some((v,i)=>i%4===3&&v===0))
  assert.equal(mat.transparent,false)
  assert.equal(mat.alphaTest,0)
  const shader={...T.ShaderLib.standard}
  mat.onBeforeCompile(shader as Parameters<typeof mat.onBeforeCompile>[0],{} as T.WebGLRenderer)
  assert.match(shader.vertexShader,/vKitFinish=kitFinish/)
  assert.doesNotMatch(shader.fragmentShader,/#include <map_fragment>/)
  assert.equal(shader.fragmentShader.match(/texture2D\(map,/g)?.length,1)
  assert.match(shader.fragmentShader,/float roughnessFactor=/)
  assert.match(shader.fragmentShader,/float metalnessFactor=/)
  mesh.geometry.dispose()
  finish.dispose()
})
