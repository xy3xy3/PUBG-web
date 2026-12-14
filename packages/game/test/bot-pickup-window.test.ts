import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,nearby} from '../src/index.js'
import {nearbyForAutoPickup,spawnLoot,take} from '../src/inventory.js'

function setup(){
  const s=createGame({mode:'br',seed:77,difficulty:'normal',bots:true,teamSize:1},[])
  const p=s.players[0]
  Object.assign(p,{x:0,z:4,y:ground('br',0,4),motion:'ground'})
  s.loot=[]
  for(let n=0;n<80;n++)spawnLoot(s,{x:230+n,y:3,z:230},'drink')
  const check=()=>{
    const actual=nearbyForAutoPickup(s,p)
    assert.deepEqual(actual,nearby(s,p))
    return actual
  }
  return {s,p,check}
}

test('bot pickup keeps insertion ties and sees same-size stack exchanges, replacement arrays and drops',()=>{
  const {s,p,check}=setup()
  const a=spawnLoot(s,p,'drink')
  const b=spawnLoot(s,p,'bandage')
  assert.deepEqual(check(),[a,b])
  const length=s.loot.length
  assert.equal(take(s,p,a),true)
  const c=spawnLoot(s,p,'aid')
  assert.equal(length,s.loot.length)
  assert.deepEqual(check(),[b,c])
  s.loot=[...s.loot].reverse()
  assert.deepEqual(check(),[c,b])
  assert.equal(take(s,p,b),true)
  assert.deepEqual(check(),[c])
  const d=spawnLoot(s,{...p,y:p.y+10},'bandage')
  assert.deepEqual(check(),[c])
  d.y=p.y
  assert.deepEqual(check(),[c,d])
})

test('the local pickup window follows bot movement and never caches door visibility',()=>{
  const {s,p,check}=setup()
  for(let x=-36;x<=36;x+=2)spawnLoot(s,{x,y:p.y,z:p.z},'drink')
  for(const x of [0,4,8,8.01,10,18,34,-24,-16,-15.9,2]){
    p.x=x
    check()
  }
  const building=architecture('br')[0]
  const door=building.parts.find(b=>b.kind==='door')!
  Object.assign(p,{x:door.x,y:door.y,z:door.z+building.front,yaw:building.front===1?0:Math.PI})
  const l=spawnLoot(s,{x:door.x,y:door.y,z:door.z-building.front},'drink')
  assert.ok(!check().includes(l))
  s.doors[door.id]=true
  assert.ok(check().includes(l))
  s.doors[door.id]=false
  assert.ok(!check().includes(l))
})
