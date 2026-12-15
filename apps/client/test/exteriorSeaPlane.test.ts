import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {islandSkin} from '../src/exteriorSkin.js'

test('only the Sanhok explorer sea is split, retaining the original plane, material and draw count',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const mask=new T.DataTexture(),depth=new T.DataTexture()
  const br=islandSkin('br',mask,depth),sanhok=islandSkin('sanhok',mask,depth)
  const original=new T.PlaneGeometry(48000,48000).rotateX(-Math.PI/2)
  const a=br.sea.geometry,b=sanhok.sea.geometry
  assert.deepEqual(a.index!.array,original.index!.array)
  assert.deepEqual(a.attributes.position.array,original.attributes.position.array)
  assert.equal(b.index!.count,24)
  assert.equal(b.groups.length,original.groups.length)
  assert.ok(!Array.isArray(sanhok.sea.material))
  b.computeBoundingBox();original.computeBoundingBox()
  assert.deepEqual(b.boundingBox,original.boundingBox)
  assert.ok(b.attributes.position.array.every((value,i)=>i%3!==1||Math.abs(value)<1e-8))
  assert.equal(sanhok.sea.material.vertexShader,br.sea.material.vertexShader)
  assert.equal(sanhok.sea.material.fragmentShader,br.sea.material.fragmentShader)
  br.dispose();sanhok.dispose();mask.dispose();depth.dispose();original.dispose()
})
