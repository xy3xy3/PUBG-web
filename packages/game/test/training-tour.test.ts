import {strict as assert} from 'node:assert'
import test from 'node:test'
import {applyDelta,circuitGates,createGame,makeDelta,neutral,predict,step,trialCar,world,type Input,type Mode} from '../src/index.js'
import {ride} from '../src/movement.js'
import {tickTrainingTour} from '../src/trainingTour.js'

const dt=1/30
const practice=(id:string):Input=>({...neutral(),commands:[{op:'practice',id}]})
function session(mode:Mode='training',peer=false){
  const players=[{id:'p',name:'Pilot',team:0}]
  if(peer)players.push({id:'q',name:'Peer',team:0})
  const s=createGame({mode,teamSize:1,seed:21,bots:false,difficulty:'normal'},players)
  const tick=(input:Partial<Input>={})=>step(s,{p:{...neutral(),...input}},dt)
  return {s,p:s.players[0],tick}
}

test('the circuit starts on crossing the line, never just on entering a car; reset needs a stopped solo driver',()=>{
  const {s,p,tick}=session()
  const n=s.cars.length,before=structuredClone(s)
  predict(s,p,practice('circuit-start'),dt)
  assert.equal(p.trainingTour,undefined)
  assert.ok(!p.car)
  tick(practice('circuit-start'))
  const c=s.cars.find(car=>car.id===p.car)!
  const run=s.players[0].trainingTour
  assert.ok(run&&run.kind==='drive')
  assert.equal(p.motion,'drive')
  assert.equal(run.start,undefined)
  assert.equal(c.fuel,100)
  const received=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(received.players[0].trainingTour,run)
  for(let k=0;k<240&&run.start===undefined;k++)tick({moveZ:1})
  assert.ok(Number(run.start)>0)
  assert.equal(trialCar(s,p),undefined)
  tick(practice('circuit-start'))
  assert.equal(s.players[0].trainingTour,run)
  c.speed=0
  c.fuel=23
  tick(practice('circuit-start'))
  assert.equal(s.cars.length,n)
  assert.equal(p.car,c.id)
  assert.equal(s.cars.find(v=>v.id===c.id)?.fuel,100)
  assert.notEqual(s.players[0].trainingTour,run)
  tick({actions:['interact']})
  assert.equal(s.players[0].trainingTour,undefined)
  tick(practice('circuit-start'))
  assert.equal(p.car,c.id)
  assert.equal(s.cars.length,n)
})

test('finite sector gates reject wrong-way, wide and skipped crossings and stop at the pier',()=>{
  const {s,p,tick}=session()
  tick(practice('circuit-start'))
  const c=s.cars.find(car=>car.id===p.car)!
  const run=p.trainingTour
  assert.ok(run&&run.kind==='drive')
  function cross(i:number,direction=1,lateral=0){
    const g=circuitGates[i],v=.1*direction
    Object.assign(run!,{prevX:g.x-v*g.dx+lateral*g.dz,prevZ:g.z-v*g.dz-lateral*g.dx})
    Object.assign(c,{x:g.x+v*g.dx+lateral*g.dz,z:g.z+v*g.dz-lateral*g.dx})
    s.time+=1
    tickTrainingTour(s,p,dt)
  }
  cross(0,-1)
  cross(0,1,7)
  assert.equal(run.start,undefined)
  cross(0,1,5.5)
  assert.ok(Math.abs(Number(run.start)-s.time+dt/2)<1e-6)
  cross(2)
  assert.equal(run.splits.length,0)
  for(let i=1;i<circuitGates.length;i++)cross(i)
  assert.equal(run.at,s.time)
  assert.deepEqual(run.splits.map(n=>Math.round(n)),[2,3,4,5,6,7,8,9])
  cross(0)
  assert.equal(run.splits.length,8)
  s.time+=12
  tickTrainingTour(s,p,dt)
  assert.equal(p.trainingTour,undefined)
})

test('the circuit does not take passengers or move cars in regular matches',()=>{
  const {s,p,tick}=session('training',true)
  const q=s.players.find(v=>v.id==='q')!
  const c=trialCar(s,p)!
  assert.ok(ride(s,q,c,1))
  assert.notEqual(trialCar(s,p),c)
  assert.ok(ride(s,p,c,0))
  assert.equal(trialCar(s,p),undefined)
  assert.equal(trialCar(s,q),undefined)
  tick(practice('circuit-start'))
  assert.equal(p.trainingTour,undefined)
  assert.equal(q.car,c.id)
  for(const mode of ['tdm','ffa','br'] as const){
    const m=session(mode,true)
    m.s.phase='playing';m.s.time=0
    m.tick(practice('circuit-start'))
    m.tick(practice('drop-course:24'))
    assert.equal(m.p.trainingTour,undefined)
    assert.ok(!m.p.car)
  }
})

test('landing records the real touchdown once at all three offsets, with retry and station reset',()=>{
  const ring=world('training').places.find(v=>v.name==='Drop Zone')!
  for(const distance of [0,24,42]){
    const {s,p,tick}=session()
    const start=practice(distance?'drop-course:'+distance:'drop-course')
    tick(practice('drop-course:99'))
    assert.equal(p.trainingTour,undefined)
    tick(start)
    const run=s.players[0].trainingTour
    assert.ok(run&&run.kind==='drop')
    assert.equal(run.offset,distance)
    assert.ok(Math.abs(p.z-ring.z-distance)<.01)
    for(let n=0;n<650&&run.at===undefined;n++)tick({moveZ:n<15&&distance?1:0})
    assert.ok(run.at)
    assert.equal(run.error,Math.hypot(p.x-ring.x,p.z-ring.z))
    if(distance)assert.ok(run.error<distance)
    const result=run.error
    for(let n=0;n<18;n++)tick({moveX:1})
    assert.equal(run.error,result)
    tick(start)
    assert.equal(p.motion,'fall')
    assert.notEqual(s.players[0].trainingTour,run)
    for(let n=0;n<650&&(!s.players[0].trainingTour?.at||p.task);n++)tick()
    tick(practice('station:garage'))
    assert.equal(s.players[0].trainingTour,undefined)
  }
})

test('the lagoon uses the real launch, a separate water course, and solo stopped reset',()=>{
  const {s,p,tick}=session()
  const boats=()=>s.cars.filter(c=>c.kind==='boat')
  const original=boats()[0]
  assert.ok(original)
  tick(practice('lagoon-start'))
  assert.equal(p.car,original.id)
  assert.equal(boats().length,1)
  const run=p.trainingTour
  assert.ok(run?.kind==='drive'&&run.water)
  for(let k=0;k<200&&run.start===undefined;k++)tick({moveZ:1})
  assert.ok(run.start)
  tick(practice('circuit-start'))
  assert.equal(p.trainingTour,run)
  for(let k=0;k<100&&boats()[0].speed>.01;k++)tick({brake:true})
  tick(practice('lagoon-start'))
  assert.notEqual(p.trainingTour,run)
  assert.equal(boats().length,1)
  assert.equal(boats()[0].x,original.x)
  assert.equal(boats()[0].z,original.z)
})
