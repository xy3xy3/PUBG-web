import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,step,weapon} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {activeHud,bloomDial,touchSlots} from '../src/fieldHud.js'
import {itemArt} from '../src/itemArt.js'
import {setLanguage} from '../src/i18n.js'
import {kitCell,kitModel} from '../src/scene/kitModels.js'

test('right-click and touch aim each advance the selected field tier without entering zoom',()=>{
  const s=createGame({mode:'training',seed:2,teamSize:1,difficulty:'normal',bots:false},[{id:'p',team:0,name:'P'}])
  const p=s.players[0],c=new Controls(preferences())
  c.player=()=>p
  p.slots[1]=weapon('orb')
  const tap=(key:string)=>{c.route(key,true,0);c.route(key,false,40)}
  const tick=()=>{
    const i=c.sample(false,100)
    assert.equal(i.aim,'hip')
    assert.deepEqual(i.actions,['mode'])
    step(s,{p:i},1/30)
    return p.slots[1]?.mode
  }
  setLanguage('zh-CN')
  assert.match(activeHud(p),/裂隙脉冲.*中档 2\/3/)
  assert.match(touchSlots(p),/aria-label="裂隙脉冲"/)
  tap('Mouse2')
  assert.equal(tick(),'far')
  tap('touch:ads')
  tap('Mouse2')
  assert.equal(tick(),'near')
  assert.equal(tick(),'mid')
  assert.deepEqual(c.sample().actions,[])
  assert.notEqual(bloomDial('near'),bloomDial('mid'))
  setLanguage('en')
  assert.match(activeHud(p),/Rift bloom.*Mid 2\/3.*×1/)
})

test('both camera passes use the same procedural orrery; it does not request an asset or cell',()=>{
  const m=new T.MeshBasicMaterial()
  const [a,b]=[true,false].map(v=>kitModel('orb',[],v).mesh(m).geometry)
  assert.ok(a.attributes.position.count>0)
  assert.deepEqual(a.attributes.position.array,b.attributes.position.array)
  for(const g of [a,b]){
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
    g.dispose()
  }
  assert.equal(kitCell('orb',[]),null)
  assert.match(itemArt('orb'),/data:image\/svg/)
  m.dispose()
})
