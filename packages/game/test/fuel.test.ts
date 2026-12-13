import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,architecture,createGame,makeDelta,neutral,predict,refuelTarget,step,world,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'
import {damage} from '../src/combat.js'
import {take} from '../src/inventory.js'

const dt=1/30
const use:Input={...neutral(),commands:[{op:'use',id:'gasCan'}]}
function setup(seat=-1){
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},
    [{id:'a',name:'Pilot',team:0},{id:'b',name:'Friend',team:0}])
  const [p,b]=s.players,c=s.cars[0]
  c.fuel=20
  p.bag={gasCan:1}
  b.bag={gasCan:1}
  Object.assign(p,{x:c.x-1.7,y:c.y,z:c.z})
  if(seat>=0)assert.ok(ride(s,p,c,seat))
  const tick=(a:Partial<Input>={},b:Partial<Input>={})=>step(s,{a:{...neutral(),...a},b:{...neutral(),...b}},dt)
  return {s,p,b,c,tick}
}

test('room supplies and initial tanks use an independent reproducible stream',()=>{
  const seeds=new Set<string>()
  for(const seed of [1,12,42,2026,12013]){
    const game=(bots:boolean)=>createGame({seed,mode:'br',difficulty:'normal',teamSize:1,bots},[])
    const s=game(false),other=game(true)
    const fuel=s.cars.map(c=>c.fuel)
    assert.ok(fuel.every(n=>n!>=25&&n!<=85))
    assert.deepEqual(other.cars.map(c=>c.fuel),fuel)
    seeds.add(fuel.join(','))
    const cans=s.loot.filter(l=>l.item==='gasCan')
    assert.equal(cans.length,world('br').places.length)
    assert.ok(cans.every(l=>architecture('br').some(b=>b.x===l.x&&b.z===l.z)))
    for(const place of world('br').places)
      assert.equal(cans.filter(l=>Math.hypot(l.x-place.x,l.z-place.z)<30).length,1)
  }
  assert.equal(seeds.size,5)
  const {s,p}=setup()
  p.bag={}
  const cans=s.loot.filter(l=>l.item==='gasCan')
  assert.equal(cans.length,2)
  assert.ok(!take(s,p,cans[0],1,0,true))
  assert.ok(take(s,p,cans[0]))
  assert.equal(p.bag.gasCan,1)
})

test('fuel follows actual throttle; forward boost costs more; empty engines coast, brake and cannot drive',()=>{
  for(const dir of [1,-1]){
    const {s,c,p,tick}=setup(0)
    tick()
    tick({moveZ:dir,brake:true})
    assert.equal(c.fuel,20)
    const command={...neutral(),moveZ:dir}
    const before=structuredClone(s)
    const local=predict(s,structuredClone(p),command,dt)
    assert.deepEqual(s,before)
    tick(command)
    assert.deepEqual(local,c)
    assert.ok(c.fuel!<20)
    if(dir===1){
      const boost=setup(0)
      boost.tick({moveZ:1,sprint:true})
      assert.ok(boost.c.fuel!<c.fuel!)
    }
    c.fuel=.0001
    c.speed=dir*6
    tick({moveZ:dir,sprint:true})
    assert.equal(c.fuel,0)
    assert.equal(c.boosting,false)
    const prev=Math.abs(c.speed)
    tick({moveZ:dir,sprint:true})
    assert.ok(Math.abs(c.speed)>0&&Math.abs(c.speed)<prev)
    for(let i=0;i<30;i++)tick({brake:true})
    tick({moveZ:dir,sprint:true})
    assert.equal(c.speed,0)
  }
})

test('outside, driver and passenger have one timer and one successful debit, safe through replay and deltas',()=>{
  for(const seat of [-1,0,1]){
    const {s,p,c,tick}=setup(seat)
    const before=structuredClone(s)
    const local=structuredClone(p)
    predict(s,local,use,dt)
    tick(use)
    assert.deepEqual(p.task,local.task)
    assert.equal(p.task?.target,c.id)
    for(let j=0;j<119;j++)tick()
    assert.equal(c.fuel,20)
    assert.equal(p.bag.gasCan,1)
    const replay=structuredClone(p),baseline=structuredClone(s)
    const preview=predict(s,replay,neutral(),dt)
    assert.deepEqual(s,baseline)
    tick()
    assert.equal(p.task,null)
    assert.equal(c.fuel,70)
    assert.equal(p.bag.gasCan,undefined)
    assert.equal(replay.task,null)
    assert.deepEqual(replay.bag,p.bag)
    if(seat>=0)assert.equal(preview?.fuel,c.fuel)
    const next=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.deepEqual(next.cars,s.cars)
    assert.deepEqual(next.players[0].bag,p.bag)
    tick(use)
    assert.equal(p.task,null)
  }
})

test('a full, overturned, moving, unreachable, or destroyed vehicle cannot spend a can',()=>{
  for(const state of [{fuel:100},{flip:Math.PI},{speed:2},{hp:0},{y:12},{x:33}]){
    const {s,p,c,tick}=setup()
    Object.assign(c,state)
    assert.equal(refuelTarget(s,p),undefined)
    tick(use)
    assert.equal(p.task,null)
    assert.equal(p.bag.gasCan,1)
  }
  const {s,p,c,tick}=setup()
  // The closed garage door blocks service from outside.
  Object.assign(c,{x:-23,z:7.5})
  Object.assign(p,{x:-23,z:10.5})
  assert.equal(refuelTarget(s,p),undefined)
  Object.assign(c,{x:-14,z:19,fuel:82})
  Object.assign(p,{x:-15.75,z:19})
  tick(use)
  for(let i=0;i<120;i++)tick()
  assert.equal(c.fuel,100)
  assert.equal(p.bag.gasCan,undefined)
})

test('cancel, motion, damage, seat change and target replacement never spend a can',()=>{
  for(const action of ['cancel','move','damage','seat','exit','target']){
    const {s,p,c,tick}=setup(action==='seat'||action==='exit'?0:-1)
    tick(use)
    assert.equal(p.task?.kind,'refuel')
    if(action==='damage')damage(s,p,5,'','zone')
    if(action==='target')c.id='car99'
    tick(action==='move'?{moveZ:1}:action==='cancel'?{actions:['cancel']}:
      action==='seat'?{actions:['seat']}:action==='exit'?{actions:['interact']}:{})
    assert.equal(p.task,null,action)
    assert.equal(p.bag.gasCan,1)
    assert.equal(c.fuel,20)
  }
})

test('only one refuel per tank; driver movement on the final tick cancels even if passenger was processed first',()=>{
  const {s,p,b,c,tick}=setup(1)
  assert.ok(ride(s,b,c,0))
  tick(use,use)
  assert.equal(p.task?.kind,'refuel')
  assert.equal(b.task,null)
  for(let i=0;i<119;i++)tick()
  tick({},{moveZ:1})
  assert.equal(p.task,null)
  assert.equal(p.bag.gasCan,1)
  assert.equal(b.bag.gasCan,1)
  assert.ok(c.fuel!<20)
})
