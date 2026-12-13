import test from 'node:test'
import assert from 'node:assert/strict'
import {fleet,vehicleTypes} from '@rift/game'
import {promptLabel,setLanguage,t} from '../src/i18n.js'

test('localized vehicle prompts preserve occupancy and match the driving HUD',()=>{
  const names={rover:'吉普',coupe:'双人跑车',sedan:'轿车',buggy:'蹦蹦'}
  for(const kind of vehicleTypes){
    const {name,seats}=fleet[kind]
    const prompt='Enter vehicle: '+name+' (1/'+seats+')'
    setLanguage('zh-CN')
    assert.equal(t(name),names[kind])
    assert.equal(promptLabel(prompt),'上车 · '+names[kind]+' (1/'+seats+')')
    setLanguage('en')
    assert.equal(promptLabel(prompt),'Enter vehicle · '+name+' (1/'+seats+')')
  }
})
