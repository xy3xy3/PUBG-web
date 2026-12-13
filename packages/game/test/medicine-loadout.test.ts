import test from 'node:test'
import assert from 'node:assert/strict'
import {capacity,createGame,defaultKit,items,MEDICINE_IDS,startingMedicines,startingWeight,step,
  throwableBudget,validKit,weight,type StartingKit,type Player} from '../src/index.js'
import {refillTraining} from '../src/inventory.js'

const modes=['tdm','ffa','training'] as const
const none={med:0,aid:0,bandage:0,drink:0,pain:0,stim:0}
const config={teamSize:1,seed:8,bots:false,difficulty:'normal'} as const
const player={id:'p',team:0,name:'Pilot'}
const counts=(p:Player)=>Object.fromEntries(MEDICINE_IDS.map(id=>[id,p.bag[id]??0]))
const legacy=(pack:number):StartingKit=>({...defaultKit(),primary:'helix',medicines:undefined,pack})

test('each medicine defaults to two with its own counts and shares the supply budget',()=>{
  assert.deepEqual(MEDICINE_IDS,Object.keys(none))
  const a=defaultKit(),b=defaultKit()
  assert.deepEqual(a.medicines,{med:2,aid:2,bandage:2,drink:2,pain:2,stim:2})
  assert.ok(validKit(a))
  const initial=startingWeight(a)
  a.medicines.drink=0
  assert.equal(b.medicines.drink,2)
  assert.equal(startingWeight(a),initial-2*items.drink.weight)
  for(const mode of modes){
    const p=createGame({...config,mode},[player]).players[0]
    assert.deepEqual(counts(p),b.medicines)
    assert.ok(weight(p)<=capacity(p))
  }
})

test('incomplete, unknown, negative, nonintegral or overweight medicine packets are invalid',()=>{
  const kit=defaultKit()
  for(const medicines of [null,[],{},[...MEDICINE_IDS],{med:1},{...none,bonus:1},
    ...[-1,.5,NaN,Infinity,'1',true,1000].map(stim=>({...none,stim}))]){
    assert.equal(validKit({...kit,medicines}),false)
  }
  assert.ok(validKit({...kit,medicines:none}))
  assert.equal(validKit({...kit,pack:1}),false)
  const full={...legacy(1),throwables:{frag:0,smoke:0,flash:21,fire:0,rift:0}}
  assert.ok(validKit(full))
  assert.equal(startingWeight(full),throwableBudget(1))
  assert.deepEqual(startingMedicines(full),none)
  assert.equal(validKit({...full,medicines:{...none,bandage:1}}),false)
})

test('older presets retain their gear and fit only the medicine defaults that the pack permits',()=>{
  for(const pack of [1,2,3]){
    const kit=legacy(pack)
    assert.ok(validKit(kit))
    const medicines=startingMedicines(kit)
    assert.equal(Object.values(medicines).every(n=>n===2),pack!==1)
    assert.ok(startingWeight(kit)<=throwableBudget(pack))
    for(const mode of modes){
      const p=createGame({...config,mode},[{...player,kit}]).players[0]
      assert.equal(p.slots[1]?.id,kit.primary)
      assert.equal(p.pack,pack)
      assert.deepEqual(counts(p),medicines)
      for(const [id,n] of Object.entries(kit.throwables))assert.equal(p.bag[id],n)
      assert.ok(weight(p)<=capacity(p))
    }
    assert.equal(kit.medicines,undefined)
  }
})

for(const mode of modes)test(mode+' keeps custom medicines, including zero, through refills and respawn',()=>{
  const expected={...none,bandage:5,med:1,pain:3,stim:1}
  const kit={...defaultKit(),medicines:{...expected}}
  const s=createGame({...config,mode},[{...player,kit}])
  const p=s.players[0]
  kit.medicines.drink=8
  assert.deepEqual(counts(p),expected)
  assert.ok(weight(p)<=capacity(p))
  if(mode==='training'){
    delete p.bag.bandage
    assert.ok(refillTraining(p,true))
    assert.deepEqual(counts(p),expected)
  }
  p.bag.med=0
  p.bag.aid=5
  s.phase='playing'
  s.time=1
  p.alive=false
  p.respawn=1/30
  step(s,{},1/30)
  assert.deepEqual(counts(p),expected)
  assert.ok(weight(p)<=capacity(p))
})

test('survival does not issue any extra medicine from the arena preset',()=>{
  const kit={...defaultKit(),medicines:{...none,drink:10}}
  assert.ok(validKit(kit))
  const p=createGame({...config,mode:'br'},[{...player,kit}]).players[0]
  assert.equal(p.startingGear,undefined)
  assert.deepEqual(p.bag,{spark:24,bandage:2})
})
