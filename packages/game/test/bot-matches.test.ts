import assert from 'node:assert/strict'
import test from 'node:test'
import {parseArgs,summarize} from '../../../scripts/bot-matches.js'

test('bot batches validate the entire seed range, repeat count and optional profiler',()=>{
  assert.deepEqual(parseArgs([]),{matches:1,seed:42,levels:['normal'],timing:false})
  assert.deepEqual(parseArgs(['2','0','all','--timing']),{matches:2,seed:0,levels:['easy','normal','hard'],timing:true})
  for(const args of [['0'],['31'],['x'],['2','4294967295'],['1','-1'],['1','9','extreme'],['1','2','all','--bad']]){
    assert.throws(()=>parseArgs(args))
  }
})

test('match summaries distinguish uncollected seats and direct zone eliminations',()=>{
  const stats=summarize([
    {id:'a',band:'lower',won:false,landed:10,pickup:13,eliminatedBy:'zone'},
    {id:'b',band:'middle',won:true,landed:9,pickup:10},
    {id:'c',band:'upper',won:false,eliminatedBy:'rift'}
  ])
  assert.deepEqual(stats,{seats:3,wins:1,landed:2,collected:2,eliminated:2,zoneEliminations:1,
    medianFirstPickupSeconds:11.5,afterLandingSamples:2,medianPickupDelaySeconds:2})
  assert.equal(summarize([]).medianFirstPickupSeconds,null)
  assert.equal(summarize([]).medianPickupDelaySeconds,null)
})
