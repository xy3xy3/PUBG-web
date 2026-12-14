import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Weather} from '../src/scene/weather.js'
import {terrainFinish,shadeFootprint} from '../src/scene/landscape.js'

test('rain film compiles only for high detail and stable quality never invalidates terrain',()=>{
  const material=new T.MeshStandardMaterial()
  const finish=terrainFinish(material,'foundry')
  const baseline=material.version
  const dryKey=material.customProgramCacheKey()
  finish.setQuality(false,true,'high')
  finish.setQuality(true,false)
  finish.setQuality(true,true,'low')
  finish.setQuality(true,true,'off')
  assert.equal(material.version,baseline)
  assert.equal(finish.header,'')
  finish.setQuality(true,true,'medium')
  const detailedKey=material.customProgramCacheKey()
  assert.notEqual(detailedKey,dryKey)
  assert.match(finish.header,/RAIN_FILM/)
  for(let i=0;i<90;i++)finish.setQuality(true,true,'high')
  assert.equal(material.version,baseline+1)
  assert.equal(material.customProgramCacheKey(),detailedKey)
  finish.setQuality(false,false,'off')
  assert.equal(material.customProgramCacheKey(),dryKey)
  assert.equal(finish.header,'')
  assert.equal(material.version,baseline+2)
})

test('a sheltered observer stops seeing drops without drying the outside world',()=>{
  const scene=new T.Scene()
  const weather=new Weather(scene,'training')
  const drops=scene.children[0]
  const roof=weather.roofs[0],eye=new T.Vector3(roof.x,roof.y-1,roof.z)
  weather.animate(eye,59,11)
  assert.equal(drops.visible,false)
  assert.equal(weather.rainfall.value,1)
  assert.equal(weather.wetness.value,1)
  // The exact same footprint used for local rain visibility is baked into
  // the ground. It must not suppress rain far beyond the eaves.
  const mask=new Uint8Array(32*32*4)
  shadeFootprint(mask,32,1,{...roof,x:.5,z:.5})
  assert.equal(mask[4*(16*32+16)+1],232)
  assert.equal(mask[4*(16*32+31)+1],0)
  eye.y=roof.y+roof.h+1
  weather.animate(eye,59,11)
  assert.equal(drops.visible,true)
  assert.equal(weather.rainfall.value,1)
  weather.animate(eye,90,11)
  assert.equal(drops.visible,false)
  assert.equal(weather.rainfall.value,0)
  assert.ok(weather.wetness.value>0)
  weather.animate(eye,8.36,11)
  assert.equal(weather.rainfall.value,0)
  assert.equal(weather.wetness.value,0)
})
