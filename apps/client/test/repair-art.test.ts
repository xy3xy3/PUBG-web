import assert from 'node:assert/strict'
import test from 'node:test'
import {MeshBasicMaterial} from 'three'
import {createGame,weapon} from '@rift/game'
import {itemArt} from '../src/itemArt.js'
import {handProp} from '../src/scene/handProps.js'
import {repairHint} from '../src/repairHud.js'
import {setLanguage} from '../src/i18n.js'
import {activeHud,touchSlots} from '../src/fieldHud.js'

test('utility props have local icons and hand meshes, HUD reflects charge count and the assigned button',()=>{
  for(const id of ['repairKit','spareTire']){
    assert.ok(handProp(id)!.vertexCount>80)
    assert.match(itemArt(id),/data:image\/svg/)
  }
  const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:1,bots:false},[{id:'p',team:0,name:'P'}])
  const p=s.players[0]
  p.slots[3]={...weapon('repairKit'),uses:2}
  p.slot=3
  p.armor.hp=30
  assert.match(activeHud(p),/<strong>2<\/strong>/)
  assert.match(touchSlots(p),/2\/3/)
  assert.match(repairHint(s,p,'Mouse5',false),/Mouse5 · Repair your vest · 30\//)
  setLanguage('zh-CN')
  try{
    assert.match(repairHint(s,p,'Mouse5',true),/^瞄准键 · 修复自己的防弹衣/)
    p.slot=4;p.slots[4]=weapon('spareTire')
    assert.match(repairHint(s,p,'Mouse5',true),/缺轮处/)
  }finally{setLanguage('en')}
})

test('repair case and spare tire stay single-draw and cheaper than their original meshes',()=>{
  const material=new MeshBasicMaterial()
  for(const [id,budget] of [['repairKit',1188],['spareTire',3120]] as const){
    const {geometry}=handProp(id)!.mesh(material)
    assert.equal(geometry.groups.length,0)
    assert.ok(geometry.index!.count/3<budget)
    geometry.dispose()
  }
  material.dispose()
})
