import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fleet,guns,items} from '@rift/game'
import {sandboxOptions,type SandboxTab} from '../src/sandboxCatalog.js'
import {setLanguage,t} from '../src/i18n.js'

test('sandbox catalogs expose the existing models exactly once and keep placement channels separate',()=>{
  const ids=(tab:SandboxTab)=>sandboxOptions(tab,'').map(o=>o.request.id)
  assert.deepEqual(ids('vehicle'),Object.keys(fleet))
  assert.deepEqual(ids('weapon'),Object.keys(guns))
  assert.deepEqual(ids('npc'),['easy','normal','hard'])
  assert.deepEqual(ids('item'),Object.keys(items).filter(id=>items[id].kind!=='weapon'))
  // A folded bike in the inventory and a placed bike are not interchangeable.
  assert.deepEqual(sandboxOptions('item','bike')[0].request,{kind:'weapon',id:'bike'})
  assert.deepEqual(sandboxOptions('vehicle','bike')[0].request,{kind:'vehicle',id:'bike'})
})

test('sandbox search accepts current labels, English, category and stable ID without changing spawn requests',()=>{
  setLanguage('zh-CN')
  try{
    for(const name of ['蹦蹦','  BuGgY  ','ＢＵＧＧＹ'])
      assert.deepEqual(sandboxOptions('vehicle',name)[0].request,{kind:'vehicle',id:'buggy'})
    assert.deepEqual(sandboxOptions('npc','困难').map(o=>o.request.id),['hard'])
    assert.deepEqual(sandboxOptions('weapon','pulse').map(o=>o.request.id),['pulse'])
    assert.ok(sandboxOptions('item','药品').some(o=>o.request.id==='bandage'))
    assert.ok(sandboxOptions('item','SMG').some(o=>o.detail.includes('SMG')))
    assert.equal(sandboxOptions('vehicle','<b>').length,0)
    assert.match(t('Sandbox panel'),/沙盒/)
    assert.match(t('Create sandbox room'),/房间/)
  }finally{setLanguage('en')}
})
