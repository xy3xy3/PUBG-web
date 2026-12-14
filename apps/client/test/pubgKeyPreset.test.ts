import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '@rift/game'
import {Controls,assign,parsePrefs,preferences} from '../src/controls.js'
import {pubgKeyboardPreset} from '../src/pubgKeyPreset.js'

test('tutorial is opt-in, protects caller settings and round-trips without the Ctrl overlap being lost',()=>{
  const before=preferences()
  before.values.fpp=91
  before.values.ads=65
  assign(before,'forward',1,'ArrowUp')
  assign(before,'seat2',0,'Ctrl+KeyE')
  const raw=JSON.stringify(before)
  const after=pubgKeyboardPreset(before)
  assert.equal(JSON.stringify(before),raw)
  assert.equal(after.values.fpp,91)
  assert.equal(after.values.ads,65)
  assert.equal(after.bind.forward.keys[1],'ArrowUp')
  assert.equal(after.bind.seat2.keys[0],'Ctrl+KeyE')
  assert.equal(after.bind.handbrake.keys[0],'KeyJ')
  assert.equal(after.bind.jump.keys[0],'Space')
  assert.equal(after.bind.vault.keys[0],'ControlLeft')
  assert.equal(after.bind.dive.keys[0],'ControlLeft')
  assert.ok(!after.bind.vault.keys.includes('Space'))
  assert.deepEqual(parsePrefs(JSON.stringify(after),true),after)
})

test('preset separates jump, vault, look, mouse aim and walking; swim retains Ctrl',()=>{
  const p=createGame({mode:'training',seed:42,difficulty:'normal',bots:false,teamSize:1},[{id:'p',name:'P',team:0}]).players[0]
  const c=new Controls(pubgKeyboardPreset(preferences()))
  c.player=()=>p
  const down=(code:string)=>c.route(code,true,100)
  const up=(code:string)=>c.route(code,false,120)
  const sample=()=>c.sample(false,120)
  down('Space');assert.deepEqual(sample().actions,['jump']);up('Space')
  down('ControlLeft');assert.deepEqual(sample().actions,['vault']);up('ControlLeft')
  down('AltLeft');assert.equal(sample().walk,true);assert.equal(c.on('free'),false);up('AltLeft')
  down('Mouse3');assert.equal(c.on('free'),true);up('Mouse3')
  down('Mouse4');assert.equal(sample().aim,'shoulder');up('Mouse4')
  down('Mouse2');assert.equal(sample().aim,'ads');up('Mouse2')
  down('ShiftLeft');assert.equal(sample().focusKey,true);up('ShiftLeft')
  p.motion='swim'
  down('ControlLeft')
  const swim=sample()
  assert.equal(swim.dive,true)
  assert.deepEqual(swim.actions,[])
  up('ControlLeft')
})

test('tutorial number keys reach the intended game slots and inventory shortcuts',()=>{
  const p=createGame({mode:'training',seed:42,difficulty:'normal',bots:false,teamSize:1},[{id:'p',name:'P',team:0}]).players[0]
  for(const item of ['flash','frag','smoke','fire','rift'])p.bag[item]=1
  const c=new Controls(pubgKeyboardPreset(preferences()))
  c.player=()=>p
  const tap=(k:string)=>{c.route(k,true,100);c.route(k,false,120);return c.sample(false,120)}
  for(const [k,a] of [['Digit1','slot2'],['Digit2','slot3'],['Digit3','slot1'],['Digit8','slot4'],['Digit9','slot5']])
    assert.deepEqual(tap(k).actions,[a])
  for(const [k,id] of [['Digit4','flash'],['Digit5','frag'],['Digit6','smoke'],['Digit7','rift'],['KeyT','fire']])
    assert.deepEqual(tap(k).commands,[{op:'equip',id}])
})
