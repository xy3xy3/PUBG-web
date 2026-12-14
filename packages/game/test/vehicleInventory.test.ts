import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,predict,type Input,type State} from '../src/index.js'
import {ride} from '../src/movement.js'
import {atCar,floor} from '../src/collision.js'

const dt=1/30
function setup(seat=0){
  const s=createGame({mode:'training',seed:8,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const c=s.cars[0],p=s.players[0]
  assert.ok(ride(s,p,c,seat))
  return {s,c,p}
}
const run=(s:State,i:Partial<Input>)=>step(s,{p:{...neutral(),...i}},dt)

test('driver and passengers can drop from moving seats without carrying loose loot along',()=>{
  for(const seat of [0,1,2,3]){
    const {s,p,c}=setup(seat)
    c.speed=13
    p.bag.bandage=4
    const prev=s.loot.length
    const i:Input={...neutral(),moveZ:1,commands:[{op:'drop',id:'bandage',count:2},{op:'drop',id:'helmet'+p.helmet.level}]}
    const hp=p.helmet.hp
    const snapshot=structuredClone(s)
    predict(s,structuredClone(p),i,dt)
    assert.deepEqual(s,snapshot)
    run(s,i)
    assert.equal(p.bag.bandage,2)
    assert.equal(p.car,c.id)
    assert.equal(p.seat,seat)
    assert.equal(s.loot.length,prev+2)
    const l=s.loot[prev]
    assert.equal(l.count,2)
    assert.equal(s.loot.at(-1)?.hp,hp)
    assert.equal(l.y,floor(s,l.x,l.z,l.y))
    assert.ok(!atCar(c,l.x,l.z,.1))
    const stored={...l}
    for(let j=0;j<12;j++)run(s,{moveZ:1})
    assert.deepEqual(l,stored)
    assert.equal(s.loot.length,prev+2)
    assert.ok(Math.abs(l.z-c.z)>2)
  }
})

test('a driver can discard equipment without leaving a stuck switch or unlocking unrelated commands',()=>{
  const {p,c,s}=setup()
  const w=p.slots[1]!
  const before=s.loot.length
  p.bag.frag=1
  run(s,{commands:[{op:'drop',id:w.id,slot:1},{op:'use',id:'frag'},{op:'practice',id:w.id}]})
  assert.equal(p.slot,0)
  assert.equal(p.slots[1],null)
  assert.equal(p.task,null)
  assert.equal(s.loot.length,before+1)
  assert.equal(s.loot.at(-1)?.weapon,w)
  const bag={...p.bag}
  const id=s.loot.at(-1)!.id
  run(s,{commands:[{op:'take',id}]})
  assert.equal(p.slots[1],null)
  c.flip=Math.PI
  run(s,{commands:[{op:'drop',id:'bandage'}]})
  assert.deepEqual(p.bag,bag)
  assert.equal(s.loot.length,before+1)
})

test('without an accessible support surface neither inventory nor ground changes',()=>{
  const {p,c,s}=setup()
  c.y=30
  const bag={...p.bag},before=s.loot.length
  run(s,{commands:[{op:'drop',id:'bandage',count:1}]})
  assert.deepEqual(p.bag,bag)
  assert.equal(s.loot.length,before)
})
