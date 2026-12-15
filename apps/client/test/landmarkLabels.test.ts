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

test('new coast and cave landmarks are drawn at their in-world positions on the large chart',()=>{
  const map=world('sanhok')
  const places=[...map.places,...(map.landmarks??[])]
  const labels=landmarkLabels(places,{x:0,z:0},450,12,name=>name.length*6.6)
  for(const name of ['Ruins','Camp Alpha','Ha Tinh','Khao','Mongnai','Camp Bravo','Kampong','Docks','Cave','Camp Charlie','Sahmee','Bhan']){
    const point=places.find(p=>p.name===name),label=labels.find(p=>p.name===name)
    assert.ok(label&&point,name)
    assert.ok(Math.abs(label.x-point.x)<45 && Math.abs(label.z-point.z)<46,name)
  }
})

test('Erangel orientation labels survive the phone-width chart',()=>{
  const map=world('br')
  const all=[...map.places,...(map.landmarks??[])]
  for(const width of [320,390,844,1440]){
    const font=12*900/width
    const labels=landmarkLabels(all,{x:0,z:0},450,font,name=>name.length*font*.56)
    for(const name of ['Relay City','Academy','Dynamo Works','Airfield'])
      assert.ok(labels.some(l=>l.name===name),width+'px: '+name)
    for(const [i,a] of labels.entries())for(const b of labels.slice(i+1))
      assert.ok(Math.abs(a.x-b.x)>=a.width+b.width||Math.abs(a.z-b.z)>=font*1.12,a.name+' / '+b.name)
  }
})
