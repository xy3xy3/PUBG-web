import assert from 'node:assert/strict'
import test from 'node:test'
import {neutral,type Input} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('the server accepts only the kick action, never a client-selected contact or equipped tool',()=>{
  const input={...neutral(),actions:['kick','kick','punch','pickaxe'],contact:{x:10,y:0,z:1},melee:{id:'pickaxe'},slot:4}
  assert.deepEqual(parseInput(input as Input),{...neutral(),actions:['kick']})
})
