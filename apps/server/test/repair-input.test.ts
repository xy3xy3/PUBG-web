import assert from 'node:assert/strict'
import test from 'node:test'
import {neutral,type Input} from '@rift/game'
import {parseInput} from '../src/validation.js'

test('repair input has no client-selected target, effect or charge count',()=>{
  const raw={...neutral(),actions:['repair','repair','repairCar'],target:'car0',uses:3,amount:999,service:{part:'body'}}
  assert.deepEqual(parseInput(raw as Input),{...neutral(),actions:['repair']})
})
