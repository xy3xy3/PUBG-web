import test from 'node:test'
import assert from 'node:assert/strict'
import {limitThrowCue} from '../src/scene/throwCue.js'

const hand=Object.freeze({x:1,y:2,z:3})
const points=[hand,{x:4,y:6,z:3},{x:8,y:3,z:3}]
test('the throw cue keeps a short flight and its true last sample',()=>{
  const cue=limitThrowCue(points,10)
  assert.ok(!cue.clipped)
  assert.deepEqual(cue.points,points)
  assert.equal(cue.points[0],hand)
})
test('the long cue follows the shared curved path and clips mid-segment without a landing dot',()=>{
  const cue=limitThrowCue(points,7.5)
  assert.ok(cue.clipped)
  assert.deepEqual(cue.points,[hand,points[1],{x:6,y:4.5,z:3}])
  assert.deepEqual(limitThrowCue(points,5),{points:[hand,points[1]],clipped:true})
  assert.deepEqual(points[2],{x:8,y:3,z:3})
})
