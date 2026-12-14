import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,capacity,createGame,defaultKit,gearMax,guns,magSize,makeDelta,MEDICINE_IDS,neutral,predict,
  reloadTime,step,trainingKitFor,validTrainingKit,weapon,weight,type Input,type TrainingKit} from '../src/index.js'
import {practice} from '../src/inventory.js'

const dt=1/30
const kit:TrainingKit={primary:'pulse.grip.combo.dot',secondary:'aurora.scope8.cheek',
  sidearm:'bolt.comboSMG',helmet:3,armor:2,pack:3}
function fixture(){
  const s=createGame({mode:'training',seed:154,teamSize:1,bots:false,difficulty:'normal'},
    [{id:'p',name:'Pilot',team:0,kit:defaultKit()}])
  const p=s.players[0]
  const tick=(options:Partial<Input>={})=>step(s,{p:{...neutral(),...options}},dt)
  return {s,p,tick}
}

test('portable training kit replaces all selectable slots in one tick without writing the lobby kit',()=>{
  const {s,p,tick}=fixture()
  p.slot=2
  p.task={kind:'heal',time:1,duration:1,target:'bandage'}
  p.hp=49
  p.bag={}
  const before=structuredClone(s)
  tick({commands:[{op:'practice',id:'training-kit',kit}]})
  assert.equal(p.task.kind,'switch')
  assert.equal(p.slot,2)
  assert.deepEqual(trainingKitFor(p),kit)
  assert.equal(p.slots[1]?.ammo,magSize(p.slots[1]!))
  assert.equal(p.hp,49)
  assert.equal(p.helmet.hp,gearMax(3))
  assert.equal(p.armor.hp,gearMax(2))
  assert.ok(MEDICINE_IDS.every(id=>p.bag[id]>=2))
  assert.ok(weight(p)<=capacity(p)+1e-6)
  assert.deepEqual(p.startingGear,before.players[0].startingGear)
  assert.equal(p.loadout,before.players[0].loadout)
  const online=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(trainingKitFor(online.players[0]),kit)
  p.slot=3
  tick({commands:[{op:'practice',id:'training-kit',kit:{...kit,sidearm:''}}]})
  assert.equal(p.slot,1)
  assert.equal(p.slots[3],null)
})

test('invalid slots, loose equipment tokens, incompatible combinations and locked actions cannot mint sets',()=>{
  const {s,p}=fixture()
  for(const k of [null,{},[],{...kit,pack:1.5},{...kit,primary:'pulse.holo.dot'},
    {...kit,primary:'repairKit'},{...kit,primary:'bolt'},{...kit,secondary:'pulse.comboSR'},
    {...kit,sidearm:'aurora'},{...kit,sidearm:'mist'},{...kit,sidearm:'__proto__'}]){
    const before=structuredClone(p)
    assert.equal(validTrainingKit(k),false)
    assert.equal(practice(s,p,'training-kit',k as TrainingKit),false)
    assert.deepEqual(p,before)
  }
  p.slots[1]=p.slots[2]=null
  p.slots[3]=weapon('repairKit')
  p.pack=p.armor.level=0
  assert.ok(validTrainingKit(trainingKitFor(p)))
  p.task={kind:'revive',time:3,duration:3}
  assert.equal(practice(s,p,'training-kit',kit),false)
  assert.equal(practice(s,p,'supplies'),false)
  p.task=null
  for(const mode of ['ffa','tdm','br'] as const){
    s.config.mode=mode
    assert.equal(practice(s,p,'training-kit',kit),false)
    assert.equal(practice(s,p,'supplies'),false)
  }
})

test('restocking keeps the active slot, movement, health and task clock; shrinking a pack conserves overflow',()=>{
  const {s,p,tick}=fixture()
  p.bag={}
  p.armor.hp=1
  p.hp=64
  p.task={kind:'heal',time:1,duration:1,target:'bandage'}
  const before=structuredClone(p.slots)
  tick({commands:[{op:'practice',id:'supplies'}]})
  assert.deepEqual(p.slots,before)
  assert.ok(p.task.time<1)
  assert.equal(p.hp,64)
  assert.equal(p.armor.hp,gearMax(p.armor.level))
  assert.ok(MEDICINE_IDS.every(id=>p.bag[id]>=2))
  p.bag={bike:3}
  p.pack=3
  const start=s.loot.length
  assert.ok(practice(s,p,'training-kit',{...kit,pack:1}))
  assert.ok(weight(p)<=capacity(p)+1e-6)
  const overflow=s.loot.slice(start).filter(l=>l.item==='bike').reduce((sum,l)=>sum+l.count,0)
  assert.equal((p.bag.bike||0)+overflow,3)
})

test('open-range reload supplies only the deficit on completion; regular and progressive clocks predict identically',()=>{
  for(const id of ['pulse','scatter','zenith','bolt'])for(const reserve of [0,1]){
    const {s,p,tick}=fixture()
    p.slot=guns[id].slot
    const w=p.slots[p.slot]=weapon(id)
    w.ammo=0
    p.bag=reserve?{[guns[id].ammo]:reserve}:{}
    const check=(opts:Partial<Input>={})=>{
      const predicted=structuredClone(p)
      predict(s,predicted,{...neutral(),...opts},dt)
      tick(opts)
      for(const key of ['bag','slots','task'] as const)assert.deepEqual(predicted[key],p[key],id+' '+key)
    }
    check({actions:['reload']})
    assert.equal(p.task?.duration,reloadTime(w))
    assert.equal(w.ammo,0)
    check({actions:['cancel']})
    assert.equal(w.ammo,0)
    assert.equal(p.bag[guns[id].ammo]??0,reserve)
    check({actions:['reload']})
    for(let n=0;n<200&&p.task;n++)check()
    assert.equal(w.ammo,magSize(w))
    assert.deepEqual(p.bag,{})
  }
})

test('regular modes, utility items and bots never get an open-range reload',()=>{
  for(const mode of ['br','ffa','tdm','training'] as const){
    const {s,p,tick}=fixture()
    s.config.mode=mode
    p.bag={}
    p.slot=mode==='training'?3:1
    const w=p.slots[p.slot]=weapon(mode==='training'?'mist':'pulse')
    w.ammo=0
    tick({actions:['reload']})
    assert.equal(p.task,null)
    assert.equal(w.ammo,0)
  }
  const {s,p}=fixture()
  p.bot=true
  p.slots[1]!.ammo=0
  p.bag={}
  predict(s,p,{...neutral(),actions:['reload']},dt)
  assert.equal(p.task,null)
})
