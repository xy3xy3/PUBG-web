import test from 'node:test'
import assert from 'node:assert/strict'
import {MapCamera} from '../src/mapCamera.js'
import {Controls,preferences} from '../src/controls.js'

test('zoom anchors the cursor; panning cannot expose points outside the map',()=>{
  const c=new MapCamera(450)
  assert.deepEqual(c.position(.25,.75),{x:-225,z:225})
  c.zoom(2,.25,.75)
  assert.deepEqual(c.position(.25,.75),{x:-225,z:225})
  c.pan(-4,4)
  assert.deepEqual(c.position(1,0),{x:450,z:-450})
  c.zoom(.01)
  assert.equal(c.factor,1)
  assert.equal(c.center.x,0)
})
test('a map input emits exactly one marker while gameplay inputs are suspended',()=>{
  const c=new Controls(preferences())
  c.waypoint={x:10,z:-20}
  assert.deepEqual(c.sample(true).waypoint,{x:10,z:-20})
  assert.equal(c.sample(true).waypoint,undefined)
  c.waypoint=null
  assert.equal(c.sample(true).waypoint,null)
  assert.equal(c.sample().waypoint,undefined)
})
