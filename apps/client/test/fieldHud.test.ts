import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,weapon} from '@rift/game'
import {defaults} from '../src/controls.js'
import {activeHud,slotHud} from '../src/fieldHud.js'

function player(){
  return createGame({mode:'training',seed:8,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'A',team:0}]).players[0]
}

test('the field HUD shows occupied slots and the actual binding rather than the slot number',()=>{
  const p=player(),bind=defaults()
  p.slot=1
  p.slots[1]=weapon('pulse')
  delete p.slots[2]
  bind.slot1.keys=['','KeyL']
  const rail=slotHud(p,bind)
  assert.match(rail,/data-slot="1" class="current"/)
  assert.match(rail,/<span>L<\/span>/)
  assert.doesNotMatch(rail,/data-slot="2"/)
  assert.equal(rail.match(/class="current"/g)?.length,1)
})

test('active readout separates remaining rounds from reserve and clears them when holstered',()=>{
  const p=player()
  p.slot=1
  p.slots[1]=weapon('pulse')
  p.slots[1].ammo=0
  p.bag.cell=77
  assert.match(activeHud(p),/rounds empty"><strong>0<\/strong> <i>\/<\/i> 77/)
  p.slot=0
  assert.doesNotMatch(activeHud(p),/rounds|77|undefined/)
})
