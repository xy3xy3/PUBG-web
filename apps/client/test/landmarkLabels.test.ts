import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from '@rift/game'
import {landmarkLabels} from '../src/landmarkLabels.js'

test('mobile tactical labels keep all four landmarks readable without letting nearby old labels collide',()=>{
  const map=world('sanhok'), all=[...map.places,...(map.landmarks??[])]
  for(const width of [320,390,844,1440]){
    const font=12*900/width
    const labels=landmarkLabels(all,{x:0,z:0},450,font,name=>name.length*font*.56)
    for(const name of ['Bootcamp','Pai Nan','Quarry','Paradise Resort'])assert.ok(labels.some(l=>l.name===name),name)
    for(const [i,a] of labels.entries())for(const b of labels.slice(i+1))
      assert.ok(Math.abs(a.x-b.x)>=a.width+b.width||Math.abs(a.z-b.z)>=font*1.12,a.name+' / '+b.name)
  }
  assert.equal(map.places.length,12,'the two new map labels do not change authoritative circle candidates')
})
