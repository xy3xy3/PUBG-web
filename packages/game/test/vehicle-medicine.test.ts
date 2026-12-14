import test from 'node:test'
import assert from 'node:assert/strict'
import {canUseMedicine,createGame,items,neutral,predict,step,type Input,type Player} from '../src/index.js'
import {ride} from '../src/movement.js'

const dt=1/30
const action=(p:Player)=>p.task
const light=['bandage','drink','pain','stim']
const heavy=['aid','med']
const use=(id:string):Partial<Input>=>({commands:[{op:'use',id}]})
function setup(){
  const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:42,bots:false},
    [{id:'b',name:'Passenger',team:0},{id:'a',name:'Driver',team:0}])
  const [b,a]=s.players,c=s.cars.find(c=>c.kind==='rover')??s.cars[0]
  for(const [p,seat] of [[a,0],[b,1]] as const){
    p.hp=40
    p.bag=Object.fromEntries([...light,...heavy].map(id=>[id,1]))
    assert.ok(ride(s,p,c,seat))
  }
  const tick=(a:Partial<Input>={},b:Partial<Input>={})=>step(s,{a:{...neutral(),...a},b:{...neutral(),...b}},dt)
  tick()
  return {s,a,b,c,tick}
}

test('parked driver and passenger can both use every medicine via the inventory command',()=>{
  for(const id of [...light,...heavy]){
    const {a,b,c,tick}=setup()
    c.handbrake=true
    assert.ok(canUseMedicine(a,id,c))
    tick(use(id),use(id))
    assert.equal(a.task?.target,id)
    assert.equal(b.task?.target,id)
    for(let n=0;n<Math.ceil(items[id].duration!/dt);n++)tick()
    for(const p of [a,b]){
      assert.equal(p.task,null)
      assert.equal(p.bag[id],undefined)
      assert.equal(items[id].kind==='heal'?p.hp:p.boost,items[id].kind==='heal'?
        Math.min(items[id].cap!,40+items[id].amount!):items[id].amount!)
    }
  }
})

test('moving driver uses bandage and boosts straight but steering interrupts without spending; passenger is unaffected',()=>{
  for(const id of light){
    const {a,b,c,tick}=setup()
    c.speed=2
    const run={moveZ:1 as const}
    tick({...use(id),...run},{...use(id),moveX:-1})
    assert.equal(a.task?.target,id)
    assert.equal(b.task?.target,id)
    tick({...run,moveX:1},{moveX:1})
    assert.equal(a.task,null)
    assert.equal(a.bag[id],1)
    assert.equal(b.task?.target,id)
    tick({...use(id),...run,moveX:-1})
    assert.equal(a.task,null)
    for(let n=0;n<Math.ceil(items[id].duration!/dt);n++)tick({moveX:.12})
    assert.equal(b.task,null)
    assert.equal(b.bag[id],undefined)
  }
})

test('quick Heal falls back to bandage and Boost chooses an energy item while driving straight',()=>{
  const {a,b,c,tick}=setup()
  c.speed=5
  tick({moveZ:1,actions:['heal']},{actions:['boost']})
  assert.equal(a.task?.target,'bandage')
  assert.equal(b.task?.target,'drink')
})

test('first aid and med kits cannot start while moving and cancel on pulling away before either seat completes',()=>{
  for(const id of heavy) {
    const {a,b,c,tick}=setup()
    c.speed=5
    assert.equal(canUseMedicine(a,id,c),false)
    tick({...use(id),moveZ:1},use(id))
    assert.equal(action(a),null)
    assert.equal(action(b),null)
    c.speed=0
    tick(use(id),use(id))
    assert.equal(a.task?.target,id)
    assert.equal(b.task?.target,id)
    a.task!.time=b.task!.time=dt
    c.speed=.24
    tick({moveZ:1})
    assert.ok(c.speed>.25,'the car rolled away on the completion tick')
    for(const p of [a,b]){
      assert.equal(p.task,null)
      assert.equal(p.bag[id],1)
      assert.equal(p.hp,40)
    }
  }
})

test('seat changes cancel seated meds and prediction does not mutate the actual player',()=>{
  const {s,a,b,c,tick}=setup()
  tick(use('bandage'))
  assert.equal(a.task?.target,'bandage')
  const local=structuredClone(a)
  predict(s,local,{...neutral(),moveX:1},dt)
  assert.equal(local.task,null)
  assert.equal(a.task?.target,'bandage')
  tick({seatRequest:2})
  assert.equal(a.seat,2)
  assert.equal(a.task,null)
  assert.equal(a.bag.bandage,1)
  tick({},use('drink'))
  c.flooded=true
  tick()
  assert.equal(b.task,null)
  assert.equal(b.bag.drink,1)
})
