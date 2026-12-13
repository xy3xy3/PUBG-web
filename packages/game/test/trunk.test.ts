import assert from 'node:assert/strict'
import test from 'node:test'
import {accessibleTrunk,applyDelta,createGame,makeDelta,neutral,predict,step,trunkCapacity,trunkWeight,type Command,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'

const dt=1/30
function setup(){
  const s=createGame({mode:'training',seed:453,bots:false,difficulty:'normal',teamSize:1},[{id:'a',name:'One',team:0},{id:'b',name:'Two',team:0}])
  const [a,b]=s.players,c=s.cars[0]
  a.bag={bandage:90}
  b.bag={}
  assert.ok(ride(s,a,c,0))
  assert.ok(ride(s,b,c,1))
  const tick=(first:Command[]=[],next:Command[]=[],input:Partial<Input>={})=>step(s,{
    a:{...neutral(),...input,commands:first},b:{...neutral(),commands:next}
  },dt)
  const store=(id:string,count?:number,slot?:number):Command=>({op:'drop',id,count,slot,trunk:c.id})
  const get=(id:string,count?:number,slot?:number):Command=>({op:'take',id,count,slot,trunk:c.id,pickup:'menu'})
  return {s,a,b,c,tick,store,get}
}

test('storage mapping, partial stack capacity, simultaneous takes and stale IDs',()=>{
  const {s,a,b,c,tick,store,get}=setup()
  assert.deepEqual(s.cars.slice(0,4).map(trunkCapacity),[250,120,150,0])
  c.kind='coupe'
  c.speed=8
  const before=structuredClone(s.loot)
  tick([store('bandage',10),store('bandage')])
  assert.equal(c.trunk?.length,1)
  assert.equal(trunkWeight(c),120)
  assert.equal(a.bag.bandage,30)
  const id=c.trunk![0].id
  tick([store('bandage',1)])
  assert.equal(a.bag.bandage,30)
  tick([get(id,10)],[get(id)])
  assert.deepEqual([a.bag.bandage,b.bag.bandage,trunkWeight(c)],[40,50,0])
  tick([store('bandage',1)])
  assert.notEqual(c.trunk![0].id,id)
  tick([get(id)],[get(id)])
  assert.equal(trunkWeight(c),2)
  assert.equal(s.events.filter(e=>e.kind==='pickup').length,2)
  assert.deepEqual(s.loot,before)
})

test('world and inventory transactions remain independent through swaps, full trunks and worn gear',()=>{
  const {s,a,c,tick,store,get}=setup()
  c.kind='coupe'
  const before=structuredClone(s.loot)
  const current=structuredClone(a.slots[1]!)
  a.helmet.hp=17
  const gear='helmet'+a.helmet.level
  tick([store(gear),store(current.id,1,1)])
  assert.ok(trunkWeight(c)>70)
  assert.equal(a.helmet.level,0)
  assert.equal(a.slots[1],null)
  assert.ok(!a.task)
  const [helmet,tool]=c.trunk!
  tick([get(helmet.id),get(tool.id)])
  assert.equal(a.helmet.hp,17)
  assert.deepEqual(a.slots[1],current)
  assert.equal(trunkWeight(c),0)
  tick([store('bandage')])
  const filled=structuredClone(c.trunk)
  tick([store(gear),store(current.id,1,1)])
  assert.deepEqual(c.trunk,filled)
  assert.equal(a.helmet.hp,17)
  assert.deepEqual(a.slots[1],current)
  assert.deepEqual(s.loot,before)
})

test('only occupants or nearby players at the stationary rear can exchange items',()=>{
  const {s,a,b,c,tick,store,get}=setup()
  tick([store('bandage',2)])
  const id=c.trunk![0].id
  tick([get(id)],[],{actions:['interact']})
  assert.equal(a.car,'')
  assert.equal(c.trunk?.length,1)
  Object.assign(a,{x:c.x,y:c.y,z:c.z-2.9})
  assert.equal(accessibleTrunk(s,a),undefined)
  tick([get(id)])
  assert.equal(c.trunk?.length,1)
  Object.assign(a,{x:c.x,y:c.y,z:c.z+2.9})
  assert.equal(accessibleTrunk(s,a),c)
  c.speed=3
  assert.equal(accessibleTrunk(s,a),undefined)
  c.speed=0
  tick([{...get(id),trunk:s.cars[1].id}])
  assert.equal(trunkWeight(c),4)
  tick([get(id)])
  assert.equal(a.bag.bandage,90)
  assert.equal(trunkWeight(c),0)
  c.kind='buggy'
  b.bag.bandage=1
  tick([],[store('bandage')])
  assert.equal(b.bag.bandage,1)
})

test('stale, destroyed, busy, down and cross-room requests neither leak nor fall back to ground',()=>{
  const {s,a,b,c,tick,store}=setup(),other=setup()
  const old=structuredClone(s)
  predict(s,structuredClone(a),{...neutral(),commands:[store('bandage',5)]},dt)
  assert.deepEqual(s,old)
  tick([store('bandage',5)])
  const keyframe=JSON.parse(JSON.stringify(old))
  const next=applyDelta(keyframe,JSON.parse(JSON.stringify(makeDelta(old,s))))
  assert.deepEqual(next.cars[0].trunk,JSON.parse(JSON.stringify(c.trunk)))
  assert.deepEqual(other.c.trunk,undefined)
  const id=c.trunk![0].id
  other.tick([other.get(id)])
  assert.equal(other.a.bag.bandage,90)
  tick([{...store('bandage'),trunk:''},{...store('bandage'),trunk:'car9999'}])
  b.down=true
  b.bag.bandage=1
  a.task={kind:'switch',time:1,duration:1}
  tick([store('bandage')],[store('bandage')])
  assert.equal(trunkWeight(c),10)
  assert.equal(a.bag.bandage,85)
  assert.equal(b.bag.bandage,1)
  const prev=structuredClone(s)
  c.hp=0
  tick([store('bandage')])
  assert.equal(c.trunk,undefined)
  assert.equal(applyDelta(prev,makeDelta(prev,s)).cars[0].trunk,undefined)
  assert.deepEqual(s.loot,old.loot)
})
