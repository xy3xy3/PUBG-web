import test from 'node:test'
import assert from 'node:assert/strict'
import { canUseMedicine, createGame, items, medicineOutcome, neutral, predict, step, type Input } from '../src/index.js'
import { command } from '../src/inventory.js'

const dt=1/30
function setup(){
  const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:73,bots:false},
    [{id:'me',name:'Pilot',team:0}])
  const p=s.players[0]
  p.hp=40
  const tick=(input:Partial<Input>={})=>step(s,{me:{...neutral(),...input}},dt)
  return {s,p,tick}
}

test('specific medicine commands spend one item at completion, even alongside quick keys and duplicate commands',()=>{
  for(const [id,expected] of Object.entries({med:100,aid:75,bandage:55,drink:40,pain:60,stim:100})){
    const {s,p,tick}=setup(),it=items[id]
    p.bag[id]=2
    assert.equal(canUseMedicine(p,id),true,id)
    const request={op:'use',id} as const
    const local=structuredClone(p)
    predict(s,local,{...neutral(),commands:[request]},dt)
    assert.equal(local.task,null)
    assert.equal(local.bag[id],2)
    tick({commands:[request,request],actions:['heal','boost']})
    assert.equal(p.task?.target,id)
    assert.equal(canUseMedicine(p,id),false)
    assert.equal(p.task?.duration,it.duration)
    for(let n=1;n<Math.round(it.duration!/dt);n++)tick()
    assert.equal(p.bag[id],2)
    tick({commands:[request]})
    assert.equal(p.task,null)
    assert.equal(p.bag[id],1)
    assert.equal(it.kind==='heal'?p.hp:p.boost,expected,id)
  }
})

test('medicine availability and use enforce the same health, boost, inventory and activity checks',()=>{
  const {s,p}=setup()
  p.bag={aid:1,med:1,pain:1,drink:0,bandage:1,cell:1}
  p.hp=75
  p.boost=100
  assert.equal(canUseMedicine(p,'med'),true)
  for(const id of ['aid','bandage','pain','cell','unknown','__proto__']){
    assert.equal(canUseMedicine(p,id),false,id)
    command(s,p,{op:'use',id})
    assert.equal(p.task,null)
  }
  p.boost=0
  assert.equal(canUseMedicine(p,'pain'),true)
  assert.equal(canUseMedicine(p,'drink'),false)
  assert.equal(canUseMedicine(p,'stim'),false)
  for(const locked of [
    {alive:false},{down:true},{launched:1},{hp:100},
    {task:{kind:'reload',time:1,duration:1}},
    {motion:'swim'},{motion:'drive'},{motion:'plane'},{motion:'chute'},{motion:'fall'},{motion:'vault'}
  ] as const){
    const actor={...p,...locked},previous=actor.task
    assert.equal(canUseMedicine(actor,'med'),false)
    command(s,actor,{op:'use',id:'med'})
    assert.equal(actor.task,previous)
    assert.equal(actor.bag.med,1)
  }
})

test('cancel or reaching the HP cap while using a medicine does not consume it',()=>{
  const {p,tick}=setup()
  p.bag.aid=1
  const use={op:'use',id:'aid'} as const
  tick({commands:[use]})
  tick({actions:['cancel']})
  assert.equal(p.task,null)
  assert.equal(p.bag.aid,1)
  tick({commands:[use]})
  p.hp=75
  for(let n=0;n<Math.round(items.aid.duration!/dt);n++)tick()
  assert.equal(p.task,null)
  assert.equal(p.hp,75)
  assert.equal(p.bag.aid,1)
})

test('medicine preview shares actual capped completion values without modifying health or boost',()=>{
  for(const [id,hp,boost,stat,value] of [
    ['bandage',40,0,'hp',55],['bandage',70,0,'hp',75],['aid',40,0,'hp',75],['med',85,0,'hp',100],
    ['drink',40,0,'boost',40],['pain',40,70,'boost',100],['stim',40,0,'boost',100]
  ] as const){
    const {p,tick}=setup()
    p.hp=hp
    p.boost=boost
    p.bag[id]=1
    const before=structuredClone(p)
    assert.deepEqual(medicineOutcome(p,id),{kind:stat==='hp'?'heal':'boost',stat,value})
    assert.deepEqual(p,before)
    if(boost===0){
      tick({commands:[{op:'use',id}]})
      for(let n=0;n<Math.round(items[id].duration!/dt);n++)tick()
      assert.equal(p[stat],value)
      assert.equal(medicineOutcome(p,id),undefined)
      if(stat==='boost')assert.equal(p.hp,hp)
    }
  }
  const {p}=setup()
  p.hp=75
  p.bag.bandage=1
  assert.equal(medicineOutcome(p,'bandage'),undefined)
  assert.equal(medicineOutcome(p,'__proto__'),undefined)
})
