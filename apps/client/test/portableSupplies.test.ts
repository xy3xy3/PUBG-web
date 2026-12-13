import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {itemArt} from '../src/itemArt.js'
import {supplies} from '../src/scene/supplies.js'

test('portable supplies have distinct inline icons and finite, grounded folded meshes',()=>{
  const art=new Set<string>()
  for(const id of ['bike','raft']){
    const svg=decodeURIComponent(itemArt(id))
    assert.match(svg,/data:image\/svg\+xml,<svg/)
    assert.doesNotMatch(svg,/undefined|NaN|Infinity/)
    art.add(svg)
    const mesh=supplies(id).mesh(new T.MeshBasicMaterial())
    mesh.geometry.computeBoundingBox()
    const {min,max}=mesh.geometry.boundingBox!
    assert.ok([...min,...max].every(Number.isFinite))
    assert.ok(min.y>-.02&&min.y<.05&&max.y>.2&&max.y<.55)
    assert.ok(max.x-min.x<.85&&max.z-min.z<.85)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  assert.equal(art.size,2)
})
