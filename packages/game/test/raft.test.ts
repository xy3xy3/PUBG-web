import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,fleet,fuelLevel,hasMotor,hasRoadTires,makeDelta,neutral,predict,
  previewMotion,promptFor,refuelTarget,step,submerged,trunkCapacity,type Car,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'
import {boatDraft} from '../src/motorboat.js'
import {spendFuel} from '../src/fuel.js'

const dt=1/30
const forward={...neutral(),moveZ:1,sprint:true,yaw:Math.PI/2}
function crew(n=4){
  const s=createGame({mode:'br',seed:3,bots:false,difficulty:'normal',teamSize:4},
    ['a','b','c','d','e'].map((id,i)=>({id,name:id,team:i<4?0:1})))
  s.phase='playing';s.time=0
  const c:Car={kind:'raft',id:'raft:1',x:30,z:-428,y:-boatDraft,yaw:Math.PI/2,hp:fleet.raft.hp,speed:0}
  s.cars.push(c)
  for(let i=0;i<n;i++)assert.ok(ride(s,s.players[i],c,i))
  const tick=(pilot:Partial<Input>={},row:Partial<Input>={})=>{
    const helper={...neutral(),...row}
    step(s,{a:{...neutral(),...pilot},b:helper,c:helper,d:helper},dt)
  }
  return {s,c,p:s.players[0],tick}
}

test('raft floats without motor, tires, storage or refueling; a surface swimmer boards using interact',()=>{
  const {s,p,c,tick}=crew(0)
  Object.assign(p,{motion:'swim',x:c.x,y:-1.22,z:c.z+1.82})
  assert.equal(promptFor(s,p),'Enter vehicle: Inflatable boat (0/4)')
  tick({actions:['interact']})
  assert.equal(p.car,c.id)
  assert.equal(c.hp,500)
  assert.ok(!hasRoadTires(c)&&!hasMotor(c)&&!trunkCapacity(c))
  p.bag.gasCan=1
  assert.equal(refuelTarget(s,p),undefined)
  spendFuel(c,1,dt)
  assert.ok(!('fuel' in c)&&!('tires' in c)&&fuelLevel(c)===0)
  tick({actions:['handbrake']})
  assert.ok(!c.handbrake)
})

test('held input is one stroke; only repeated presses add thrust, and only seat one steers',()=>{
  const {s,c,tick}=crew()
  for(let i=0;i<120;i++)tick(forward,{moveZ:1,moveX:1})
  assert.equal(c.speed,fleet.raft.cruise)
  assert.equal(c.yaw,Math.PI/2)
  assert.equal(c.strokes?.filter(v=>v.left).length,0)
  const before=structuredClone(s)
  for(let i=0;i<75;i++)tick(forward,{moveZ:Number(i%11===1)})
  assert.equal(c.speed,60/3.6)
  assert.equal(c.strokes?.length,3)
  assert.deepEqual(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s)))).cars,JSON.parse(JSON.stringify(s.cars)))
  tick({brake:true},{moveZ:1,actions:['interact']})
  assert.ok(c.speed<60/3.6)
  for(let i=0;i<60;i++)tick({brake:true})
  assert.equal(c.speed,0)
  for(let i=0;i<60;i++)tick({moveX:1})
  assert.ok(c.yaw>Math.PI/2+.5)
  tick({moveZ:-1})
  assert.ok(c.speed<0)
  tick({brake:true},{moveZ:1,actions:['interact']})
  assert.ok(!c.strokes?.length)
  assert.ok(s.players.slice(1,4).every(v=>v.motion==='swim'))
})

test('driver preview replays confirmed crew strokes without mutating the previous raft snapshot',()=>{
  const {s,c,p,tick}=crew()
  tick(forward,forward)
  const local=structuredClone(p)
  for(let i=0;i<75;i++){
    const prev=structuredClone(c)
    const frame=previewMotion(s,p,forward,dt,c),predicted=predict(s,local,forward,dt)
    assert.deepEqual(c,prev)
    tick(forward,forward)
    assert.deepEqual(c,frame.car)
    assert.deepEqual(c,predicted)
    assert.deepEqual([local.x,local.y,local.z],[p.x,p.y,p.z])
  }
  assert.equal(c.speed,25/3.6)
  assert.equal(c.y,-boatDraft)
  assert.ok(!c.boosting&&!c.fuel)
})

test('a punctured raft sinks without a motor explosion or crash penalty, and empties all seats',()=>{
  const {s,c,tick}=crew()
  const hp=s.players.map(p=>p.hp)
  const initialY=c.y
  tick(forward,forward)
  c.hp=0
  tick()
  assert.ok(c.y<initialY&&c.y>initialY-.1)
  assert.equal(c.speed,0)
  for(const [k,p] of s.players.slice(0,4).entries()){
    assert.equal(p.car,'')
    assert.equal(p.motion,'swim')
    assert.equal(p.hp,hp[k])
    assert.ok(!submerged(p))
    assert.ok(!promptFor(s,p).startsWith('Enter vehicle'))
  }
  assert.ok(!s.events.some(e=>e.kind==='blast'))
  for(let n=0;n<60;n++)tick()
  assert.ok(c.y<initialY-1)
})
