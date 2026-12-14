import test from 'node:test'
import assert from 'node:assert/strict'
import {inventoryCharacter} from '../src/inventoryCharacter.js'

function gear(level:number){
  return Object.freeze({level,hp:50})
}

test('the offline portrait covers all 64 equipment combinations without mutating the player',()=>{
  const portraits=new Set<string>()
  for(let pack=0;pack<=3;pack++)for(let armor=0;armor<=3;armor++)for(let helmet=0;helmet<=3;helmet++){
    const p=Object.freeze({pack,armor:gear(armor),helmet:gear(helmet)})
    const image=inventoryCharacter(p)
    assert.equal(image.match(/class="pilot-layer"/g)?.length,1+[pack,armor,helmet].filter(Boolean).length)
    assert.equal(inventoryCharacter({...p,armor:{level:armor,hp:1}}),image)
    portraits.add(image)
  }
  assert.equal(portraits.size,64)
})

test('invalid tiers cannot spill over into another atlas row',()=>{
  const empty=inventoryCharacter({pack:0,helmet:gear(0),armor:gear(0)})
  assert.equal(inventoryCharacter({pack:4,helmet:gear(-1),armor:gear(1.5)}),empty)
})

test('appearance does not alias either 64-entry outfit cache, including old snapshots',()=>{
  const portraits=new Set<string>()
  for(let pack=0;pack<=3;pack++)for(let armor=0;armor<=3;armor++)for(let helmet=0;helmet<=3;helmet++){
    const gearSet={pack,armor:gear(armor),helmet:gear(helmet)}
    const male=inventoryCharacter({...gearSet,appearance:'male'})
    const female=inventoryCharacter({...gearSet,appearance:'female'})
    assert.equal(inventoryCharacter(gearSet),male)
    assert.match(female,/data-appearance="female"/)
    portraits.add(male)
    portraits.add(female)
  }
  assert.equal(portraits.size,128)
})
