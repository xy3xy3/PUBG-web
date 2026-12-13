import {test} from 'node:test'
import assert from 'node:assert/strict'
import {items,mapNames,world,type MapId} from '@rift/game'
import {defaults,ranges} from '../src/controls.js'
import {preferredLanguage,promptLabel,setLanguage,t} from '../src/i18n.js'

test('language choice overrides browser detection',()=>{
  assert.equal(preferredLanguage(null,'zh-Hans-CN'),'zh-CN')
  assert.equal(preferredLanguage(null,'en-GB'),'en')
  assert.equal(preferredLanguage('en','zh-CN'),'en')
  assert.equal(preferredLanguage('zh-CN','en-US'),'zh-CN')
  assert.equal(preferredLanguage('invalid','fr-FR'),'en')
})

test('localization covers controls, items and map labels without changing player names',()=>{
  setLanguage('zh-CN')
  const labels=[
    ...Object.values(items).map(item=>item.name),
    ...Object.values(defaults()).map(action=>action.label),
    ...Object.values(ranges).map(range=>range[0]),
    ...Object.values(mapNames),
    ...Object.keys(mapNames).flatMap(id=>world(id as MapId).places.map(p=>p.name))
  ]
  const models=['M416','Beryl M762','ACE32','AUG','MP5K','UMP','Vector','M24','Kar98k','Mini14','Mk12','SLR','Dragunov','S12K','S686','S1897','M249','RPD','AWM','Lynx AMR','Groza','FAMAS']
  for(const model of models){
    assert.ok(labels.includes(model),model)
    assert.equal(t(model),model)
  }
  for(const label of labels)if(!models.includes(label))assert.match(t(label),/\p{Script=Han}/u,label)
  assert.equal(promptLabel('Take Bandage'),'拾取 绷带')
  assert.equal(promptLabel('Revive Bandage'),'救援 Bandage')
  assert.equal(t('Deploying in {0}s',3),'3 秒后开始')
  setLanguage('en')
  for(const label of labels)assert.equal(t(label),label)
  assert.equal(t('Deploying in {0}s',3),'Deploying in 3s')
})
