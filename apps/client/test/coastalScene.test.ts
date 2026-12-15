import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from '@rift/game'
import {DistrictBatch} from '../src/scene/architecture.js'
import {monsoonLandmark} from '../src/scene/monsoonLandmarks.js'

test('coastal scenery uses the same batched stone and metal surfaces as the other island',()=>{
  const parts=world('br').boxes.filter(b=>b.kind.startsWith('poi-'))
  assert.ok(parts.some(b=>b.kind==='poi-mast-anchor'))
  assert.ok(parts.some(b=>b.kind==='poi-tank'))
  const patch=new DistrictBatch()
  for(const b of parts){
    const before=patch.walls.vertexCount+patch.trim.vertexCount
    assert.ok(monsoonLandmark(b,patch),b.kind)
    assert.ok(patch.walls.vertexCount+patch.trim.vertexCount>before,b.kind)
  }
  assert.ok(patch.walls.vertexCount+patch.trim.vertexCount<10000)
})
