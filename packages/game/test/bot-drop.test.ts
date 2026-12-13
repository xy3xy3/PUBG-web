import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,step,ground,guns,type Config} from '../src/index.js'
import {spawnLoot} from '../src/inventory.js'

const config:Config={mode:'br',bots:true,difficulty:'normal',seed:771,teamSize:1}
const human={id:'human',name:'Pilot',team:0}
test('BR human keeps the old kit while NPCs board the aircraft unarmed',()=>{
  const s=createGame(config,[human])
  assert.ok(s.players[0].slots[3])
  assert.ok(s.players[0].bag.bandage)
  for(const p of s.players.filter(p=>p.bot)){
    assert.equal(p.motion,'plane')
    assert.equal(p.slot,0)
    assert.ok(p.slots.every(w=>!w))
    assert.deepEqual(p.bag,{})
  }
  const arena=createGame({...config,mode:'tdm'},[human])
  assert.ok(arena.players.filter(p=>p.bot).every(p=>p.slots[1]?.id))
})
test('an unarmed BR NPC jumps and glides, then acquires a real item through movement',t=>{
  t.mock.method(Math,'random',()=>.5)
  const s=createGame(config,[human])
  const p=s.players[1]
  s.players=[s.players[0],p]
  const dt=1/30
  let start:typeof p|undefined, sawCanopy=false
  for(let n=0;n<2000&&p.motion!=='ground';n++){
    step(s,{},dt)
    if(!start&&p.motion==='fall')start={...p}
    if(p.motion==='chute')sawCanopy=true
    assert.ok(!p.slots[1]&&!p.slots[3])
  }
  assert.ok(start&&sawCanopy)
  assert.equal(p.motion,'ground')
  assert.ok(Math.hypot(p.x-start.x,p.z-start.z)>15)
  // Move away from the settlement so the only acquisition is the explicit fixture.
  s.loot=[]
  Object.assign(s.players[0],{motion:'ground',x:200,z:-200,y:ground('br',200,-200)})
  Object.assign(p,{motion:'ground',x:0,z:4,y:ground('br',0,4),yaw:0})
  const point={x:0,z:0,y:ground('br',0,0)}
  const weapon=spawnLoot(s,point,'pulse')
  for(let n=0;n<150&&!p.slots[1];n++)step(s,{},dt)
  assert.equal(p.slots[1]?.id,'pulse')
  assert.ok(guns[p.slots[1].id].mag>0)
  assert.ok(!s.loot.some(l=>l.id===weapon.id))
})
