import test from 'node:test'
import assert from 'node:assert/strict'
import {BLUE_ZONE_CLOSE_TIME,BLUE_ZONE_PHASES,zonePlan} from '@rift/game'
import {setLanguage} from '../src/i18n.js'
import {ZoneNotice} from '../src/zoneNotice.js'

test('each waiting phase emits one five-second cue despite repeated HUD paints',()=>{
  const cue=new ZoneNotice(),shown:number[]=[]
  let previous=''
  for(let i=0;i<=BLUE_ZONE_CLOSE_TIME*4+10;i++){
    const plan=zonePlan(9,i/4)
    const text=cue.read('one',plan,false)
    assert.equal(cue.read('one',plan,false),text)
    if(text){
      assert.equal(text,'Zone shrinks in 5s')
      assert.ok(!plan.closing&&!plan.pending&&!plan.done&&plan.seconds===5)
      if(!previous)shown.push(plan.phase)
    }
    previous=text
  }
  assert.deepEqual(shown,BLUE_ZONE_PHASES.map((_,i)=>i))
})

test('blocking a cue suppresses replay on menu close, snapshot rewind or a late first frame',()=>{
  const cue=new ZoneNotice(),plan=zonePlan(42,52)
  assert.ok(cue.read('one',plan,false))
  assert.equal(cue.read('one',plan,true),'')
  assert.equal(cue.read('one',plan,false),'')
  assert.equal(cue.read('two',plan,true),'')
  assert.equal(cue.read('two',plan,false),'')
  assert.equal(cue.read('three',zonePlan(42,53),false),'')
  assert.equal(cue.read('three',plan,false),'')
  setLanguage('zh-CN')
  try{assert.equal(cue.read('new',plan,false),'安全区将在 5 秒后缩小')}finally{setLanguage('en')}
})
