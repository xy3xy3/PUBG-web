import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preferences,parsePrefs} from '../src/controls.js'
import {motionModes,reduceMotion} from '../src/motion.js'

test('decorative motion follows live OS changes unless explicitly overridden',()=>{
  assert.equal(preferences().motion,'system')
  for(const system of [true,false]){
    assert.equal(reduceMotion('system',system),system)
    assert.equal(reduceMotion('full',system),false)
    assert.equal(reduceMotion('reduce',system),true)
  }
})

test('saved motion setting, import and legacy fallbacks',()=>{
  for(const motion of [...motionModes,undefined,1,'false','always']){
    const raw=JSON.stringify({...preferences(),motion})
    for(const local of [true,false])assert.equal(parsePrefs(raw,local).motion,
      motion==='reduce'||motion==='full'?motion:'system')
  }
})
