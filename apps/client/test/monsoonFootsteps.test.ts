import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,solids} from '@rift/game'
import {footMaterial} from '../src/fieldAudio.js'

const map='sanhok'
const s=createGame({mode:'br',brMap:map,seed:321,difficulty:'normal',bots:false,teamSize:1},
  [{id:'p',team:0,name:'Pilot'}])
const at=(x:number,z:number,y=ground(map,x,z))=>footMaterial(s,{...s.players[0],x,y,z,motion:'ground'})
function top(x:number,z:number,kind:string){
  const b=solids(s,x,z,0).find(b=>b.kind===kind)
  assert.ok(b,kind+' missing at '+[x,z])
  return at(x,z,b.y+b.h)
}

test('Monsoon timber spans use wood at both the water crossing and the flush landings',()=>{
  assert.equal(top(-69,66,'poi-planks'),'wood') // Pai Nan footbridge
  assert.equal(top(-101,66,'poi-planks'),'wood') // only 14 cm above the bank
  assert.equal(top(-301,-207,'poi-planks'),'wood') // north inlet: flush
  assert.equal(top(-316,-207,'poi-planks'),'wood') // under the thatched roof
  assert.equal(top(128,13,'poi-planks'),'wood') // Bhan gallery
  assert.equal(at(128,13),'grass') // same x/z beneath that gallery
})

test('Monsoon stone, metal, timber and masonry contacts override the terrain below',()=>{
  assert.equal(top(-201,70,'poi-rock'),'gravel')
  assert.equal(top(-201,70,'poi-limestone'),'gravel')
  assert.equal(top(119,-146.6,'rock'),'gravel')
  assert.equal(top(155,28.125,'poi-metal'),'metal')
  assert.equal(top(321,264,'poi-concrete'),'concrete')
  assert.equal(top(327.5,264,'poi-planks'),'wood')
})

test('Monsoon wading, dry shores and worn paths follow the terrain',()=>{
  for(const [x,z] of [[235,53],[213,35]]){
    assert.ok(ground(map,x,z)<0&&ground(map,x,z)>-1.25)
    assert.equal(at(x,z),'water')
  }
  assert.equal(at(228,53),'gravel')
  assert.equal(at(228,-145),'gravel')
  assert.equal(at(231,-145),'grass')
  assert.equal(at(228,-140),'concrete')
})
