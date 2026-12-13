import test from 'node:test'
import assert from 'node:assert/strict'
import {neutral,type Input} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('physical focus input is optional, boolean only, and independent from sprint',()=>{
  for(const value of [true,false,undefined,'true',1,{},null]){
    const input=parseInput({...neutral(),sprint:true,focusKey:value} as Input)!
    assert.equal(input.focusKey,typeof value==='boolean'?value:undefined)
    assert.equal(input.sprint,true)
  }
})
