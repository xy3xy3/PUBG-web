import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,modelEnds,weapon} from '@rift/game'
import {activeHud,touchSlots} from '../src/fieldHud.js'
import {itemArt} from '../src/itemArt.js'
import {setLanguage} from '../src/i18n.js'
import {kitCell,kitModel} from '../src/scene/kitModels.js'
import {supplies} from '../src/scene/supplies.js'

test('mist art is shared across the two camera passes; the reserve gets its own tile and scene prop',()=>{
  const m=new T.MeshBasicMaterial()
  const variants=[kitModel('mist',[],true),kitModel('mist',[],false),supplies('mistPod')]
  const [hand,world,pod]=variants.map(b=>b.mesh(m).geometry)
  assert.deepEqual(hand.attributes.position.array,world.attributes.position.array)
  assert.notEqual(hand.attributes.position.count,pod.attributes.position.count)
  assert.equal(kitCell('mist',[]),null)
  hand.computeBoundingBox()
  assert.ok(Math.abs(-hand.boundingBox!.min.z-modelEnds.mist*.01)<.002)
  assert.ok(hand.boundingBox!.max.y<.1)
  for(const g of [hand,world,pod]){
    assert.ok(g.attributes.position.count>0)
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    g.dispose()
  }
  m.dispose()
  for(const item of ['mist','mistPod']){
    assert.match(itemArt(item),/data:image\/svg/)
    assert.notEqual(itemArt(item),itemArt('smoke'))
  }
  assert.notEqual(itemArt('mist'),itemArt('mistPod'))
})

test('desktop and touch display the charge and its reserve, not the independent smoke stack',()=>{
  setLanguage('zh-CN')
  const p=createGame({mode:'training',seed:9,teamSize:1,difficulty:'normal',bots:false},[{id:'p',team:0,name:'P'}]).players[0]
  p.slot=3
  p.slots[3]=weapon('mist')
  p.bag={smoke:1,mistPod:3}
  assert.match(activeHud(p),/烟雾投射器.*<strong>1<\/strong> <i>\/<\/i> 3/)
  assert.match(touchSlots(p),/data-slot="3" aria-pressed="true".*烟雾投射器.*<span>1<\/span>\/3/)
  p.slots[3].ammo=0
  setLanguage('en')
  assert.match(activeHud(p),/Mist projector.*rounds empty.*<strong>0<\/strong>/)
})
