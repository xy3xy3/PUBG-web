import assert from 'node:assert/strict'
import test from 'node:test'
import {MeshBasicMaterial} from 'three'
import {world,ground,roadHeight} from '@rift/game'
import {Batch} from '../src/scene/geometry.js'
import {rainCrown,estuarySpan,estuaryApproachY} from '../src/scene/monsoon.js'

test('the two tropical crowns use deterministic bounded geometry above the trunk base',()=>{
  for(const palm of [true,false]){
    const a=rainCrown(palm),b=rainCrown(palm)
    assert.deepEqual(a.attributes.position.array,b.attributes.position.array)
    assert.ok(a.index!.count/3<=100)
    for(const attribute of Object.values(a.attributes)){
      assert.equal(attribute.count,a.attributes.position.count)
      assert.ok(attribute.array.every(Number.isFinite))
    }
    a.computeBoundingBox()
    const {min,max}=a.boundingBox!
    assert.ok(min.y>.25&&max.y>.92&&max.y<1.2)
    assert.ok(max.x-min.x>.65&&max.z-min.z>.65)
    a.dispose();b.dispose()
  }
})

test('Monsoon decks, piers and rails match world collision bounds in all four tidal crossings',()=>{
  const spans=world('sanhok').boxes.filter(b=>['bridge','pier','parapet'].includes(b.kind))
  assert.equal(spans.filter(b=>b.kind==='bridge').length,4)
  for(const b of spans){
    const patch={walls:new Batch(),trim:new Batch()}
    estuarySpan(b,patch)
    const m=patch.walls.mesh(new MeshBasicMaterial())
    m.geometry.computeBoundingBox()
    const {min,max}=m.geometry.boundingBox!
    for(const [a,expected] of [[min.x,b.x-b.w/2],[max.x,b.x+b.w/2],[min.y,b.y],[max.y,b.y+b.h],
      [min.z,b.z-b.d/2],[max.z,b.z+b.d/2]])assert.ok(Math.abs(a-expected)<.0001)
    if(b.kind==='bridge'){
      assert.ok(ground('sanhok',b.x,b.z)<0)
      assert.equal(roadHeight('sanhok',b.x,b.z),b.y+b.h)
      for(const sign of [-1,1]){
        const x=b.x+(b.w>b.d?sign*(b.w/2-1):0),z=b.z+(b.d>b.w?sign*(b.d/2-1):0)
        const bank=ground('sanhok',x,z)
        assert.equal(bank,b.y+b.h)
        const recess=bank-estuaryApproachY(x,z,bank)
        assert.ok(recess>.02&&recess<.08,'dry abutment must be just beneath the deck')
      }
      assert.ok(patch.trim.vertexCount>0)
    }
    m.geometry.dispose();m.material.dispose()
  }
})
