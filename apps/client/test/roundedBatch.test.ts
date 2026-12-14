import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial} from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {Batch,padded,soft} from '../src/scene/geometry.js'

test('indexed rounded parts preserve every baked triangle, vertex normal, tint and UV seam',()=>{
  const packed=new Batch(),raw=new Batch()
  for(const [geometry,radius] of [[soft,.16],[padded,.34]] as const){
    const reference=new RoundedBoxGeometry(1,1,1,1,radius)
    assert.ok(geometry.index)
    assert.ok(geometry.attributes.position.count<reference.attributes.position.count/2)
    const args=[0x437b99,.17,.26,-.74,.31,1.73,.86,.2,-.8,radius] as const
    packed.part(geometry,...args)
    raw.part(reference,...args)
    reference.dispose()
  }
  const material=new MeshBasicMaterial()
  const a=packed.mesh(material).geometry,b=raw.mesh(material).geometry
  const expanded=a.toNonIndexed(),expected=b.toNonIndexed()
  for(const key of ['position','normal','uv','color']){
    assert.deepEqual(expanded.attributes[key].array,expected.attributes[key].array,key)
  }
  for(const resource of [material,a,b,expanded,expected])resource.dispose()
})
