import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,weapon} from '@rift/game'
import {defaults} from '../src/controls.js'
import {activeHud,slotHud,touchSlots} from '../src/fieldHud.js'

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

test('open-range reserve labels match the simulation without changing other modes, bots or sealed items',()=>{
  const p=player()
  p.slot=1
  p.slots[1]=weapon('pulse')
  p.bag.cell=0
  assert.match(activeHud(p,'training'),/∞/)
  assert.match(touchSlots(p,'training'),/∞/)
  assert.doesNotMatch(activeHud(p,'ffa'),/∞/)
  assert.doesNotMatch(touchSlots(p,'tdm'),/∞/)
  p.bot=true
  assert.doesNotMatch(activeHud(p,'training'),/∞/)
  p.bot=false
  for(const id of ['mist','onyx']){
    p.slots[1]=weapon(id)
    assert.doesNotMatch(activeHud(p,'training'),/∞/)
  }
})

test('touch creates actual equipped buttons and does not duplicate the throwable control',()=>{
  const p=player()
  p.slot=2
  p.slots[1]=weapon('pulse')
  p.slots[2]=weapon('surge')
  p.bag.frag=2
  const buttons=touchSlots(p)
  assert.match(buttons,/data-slot="2" aria-pressed="true"/)
  assert.match(buttons,/data-slot="1" aria-pressed="false"/)
  assert.doesNotMatch(buttons,/data-slot="5"/)
  assert.equal(buttons.match(/<button /g)?.length,Object.values(p.slots).filter(Boolean).length)
  delete p.slots[1]
  assert.doesNotMatch(touchSlots(p),/data-slot="1"/)
})

test('the touch rail follows the current surface and seat state',()=>{
  const p=player()
  p.motion='swim'
  p.y=-1.4
  assert.match(touchSlots(p),/data-slot="3"/)
  assert.doesNotMatch(touchSlots(p),/data-slot="[124]"/)
  p.y=-2.4
  assert.equal(touchSlots(p),'')
  p.motion='drive'
  p.seat=0
  assert.equal(touchSlots(p),'')
  p.seat=1
  assert.match(touchSlots(p),/data-slot="1"/)
  assert.doesNotMatch(touchSlots(p),/data-slot="4"/)
  p.alive=false
  assert.equal(touchSlots(p),'')
})
