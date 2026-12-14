import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,ground,nearby,world} from '../src/index.js'
import {clear,obstructed} from '../src/collision.js'
import {afloat} from '../src/motorboat.js'

test('Monsoon loose supplies are reachable after the full vehicle fleet spawns',()=>{
  const s=createGame({mode:'br',brMap:'sanhok',seed:731,teamSize:4,bots:true,difficulty:'normal'},
    [{id:'local',name:'Pilot',team:0}])
  const p=s.players[0],towns=world('sanhok').places
  const boats=s.cars.filter(c=>c.kind==='boat')
  const rafts=s.loot.filter(l=>l.item==='raft')
  assert.ok(boats.length>0)
  for(const c of s.cars)
    assert.ok(c.kind==='boat'?afloat(s,c):c.y>0&&!obstructed(s,c),c.id)
  for(const boat of boats)
    assert.ok(rafts.some(l=>Math.hypot(l.x-boat.x,l.z-boat.z)<45),'no nearby raft: '+boat.id)
  for(const town of towns)for(const item of ['bike','repairKit','gasCan'])
    assert.ok(s.loot.some(l=>l.item===item&&Math.hypot(l.x-town.x,l.z-town.z)<55),town.name+': '+item)
  // Map anchors alone miss items added later, e.g. portable vehicles under parked cars.
  for(const l of s.loot){
    const {x,y,z}=l
    assert.ok(y>0&&y===ground('sanhok',x,z)&&clear(s,x,y,z,1.82,.22),l.item+' at '+x+','+z)
    Object.assign(p,{x,y,z,motion:'ground'})
    assert.ok(nearby(s,p).includes(l),l.id)
  }
})
