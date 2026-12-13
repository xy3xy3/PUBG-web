import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {handProp} from '../src/scene/handProps.js'

test('handheld props have distinct baked silhouettes anchored at the common palm',()=>{
  const material=new T.MeshBasicMaterial()
  const widths=[]
  for(const id of ['blade','crowbar','pan','pickaxe']){
    const b=handProp(id)!
    const geometry=b.mesh(material).geometry
    const {position,normal,color}=geometry.attributes
    for(const a of [position,normal,color])assert.ok(a.array.every(Number.isFinite))
    assert.equal(color.count,position.count)
    assert.equal(geometry.groups.length,0)
    geometry.computeBoundingBox()
    const box=geometry.boundingBox!
    assert.ok(box.containsPoint(new T.Vector3())&&box.max.y>.3&&box.min.y<-.07)
    widths.push(box.max.x-box.min.x)
    geometry.dispose()
  }
  assert.deepEqual(widths,[...widths].sort((a,b)=>a-b))
  assert.equal(new Set(widths).size,4)
  assert.equal(handProp('pulse'),undefined)
})
