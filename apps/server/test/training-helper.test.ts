import test from 'node:test'
import assert from 'node:assert/strict'
import {neutral,type TrainingKit} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('the socket rebuilds only valid training kit fields, never arbitrary gear or lobby data',()=>{
  const kit={primary:'pulse.dot',secondary:'surge.scope',sidearm:'bolt',helmet:2,armor:3,pack:2}
  const parse=(input:unknown)=>parseInput({...neutral(),commands:[{op:'practice',id:'training-kit',kit:input as TrainingKit}]})!.commands
  const clean=parse({...kit,hp:999,bag:{bike:9},otherPlayer:'p2'})
  assert.deepEqual(clean,[{op:'practice',id:'training-kit',kit}])
  for(const invalid of [undefined,null,[],{...kit,primary:'constructor'},{...kit,pack:0},
    {...kit,primary:'pulse.dot.holo'},{...kit,secondary:'bolt'},{...kit,sidearm:'surge'}])
    assert.deepEqual(parse(invalid),[])
  assert.deepEqual(parseInput({...neutral(),commands:[{op:'practice',id:'supplies',kit}]})!.commands,
    [{op:'practice',id:'supplies'}])
})
