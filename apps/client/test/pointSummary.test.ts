import test from 'node:test'
import assert from 'node:assert/strict'
import {pointSummary} from '../src/pointSummary.js'

test('scatter widths use each run prefix, not the start of a concatenated plot',()=>{
  const dots=[0,1,2,3,4].flatMap(n=>Array.from({length:30},(_,i)=>({x:n*2+i,y:3*n-i})))
  assert.deepEqual(pointSummary(dots,5),[
    {width:8,height:12},{width:12,height:16},{width:27,height:31}
  ])
})

test('a short trace is not padded; a single first point cannot measure spread',()=>{
  const dots=Array.from({length:8},(_,i)=>({x:-i,y:i*2}))
  assert.deepEqual(pointSummary(dots,1),[null,{width:4,height:8},null])
  assert.deepEqual(pointSummary([],1),[null,null,null])
  assert.deepEqual(pointSummary(dots,3),[null,null,null])
  assert.deepEqual(pointSummary(dots,0),[null,null,null])
})

test('coincident points measure zero; invalid samples do not poison valid earlier windows',()=>{
  const dots=Array.from({length:40},()=>({x:-2,y:8}))
  dots[19].x=NaN
  assert.deepEqual(pointSummary(dots,2),[{width:0,height:0},{width:0,height:0},null])
})
