import test from 'node:test'
import assert from 'node:assert/strict'
import {neutral,type Command} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('invalid trunk commands cannot become plain ground drops',()=>{
  const store={op:'drop',id:'bandage',trunk:'car12',count:3} as const
  const take={op:'take',id:'tcar12-1',trunk:'car12',pickup:'drag'} as const
  const read=(...commands:Command[])=>parseInput({...neutral(),commands})?.commands
  assert.deepEqual(read(store,take),[store,take])
  for(const trunk of ['',null,[],{},123,'car3:','constructor','car-3','car000000000'])
    assert.deepEqual(read({...store,trunk} as Command),[])
  assert.deepEqual(read({...store,slot:6},{...store,op:'use'},{...take,count:0}),[])
})
