import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,ground,createGame,fleet,hasMotor,hasRoadTires,makeDelta,neutral,predict,previewMotion,
  promptFor,rearSeatAllowed,refuelTarget,step,trunkCapacity,weapon,type Mode} from '../src/index.js'
import {atCar,obstructed} from '../src/collision.js'
import {ride} from '../src/movement.js'

const dt=1/30
function start(mode:Mode='training'){
  const s=createGame({mode,seed:42,bots:false,difficulty:'normal',teamSize:1},
    ['a','b'].map((id,team)=>({id,name:id,team})))
  s.phase='playing'
  s.time=0
  const bikes=s.cars.filter(c=>c.kind==='motorcycle')
  return {s,bikes,c:bikes[0],p:s.players[0],q:s.players[1]}
}

test('motorcycle stations are clear, narrow, powered, and not four-wheel service targets',()=>{
  for(const mode of ['training','br','ffa','tdm'] as const){
    const {s,bikes}=start(mode)
    assert.equal(bikes.length,mode==='training'?1:mode==='br'?4:0)
    for(const c of bikes){
      assert.ok(!obstructed(s,c)&&hasMotor(c)&&!hasRoadTires(c))
      assert.equal(trunkCapacity(c),0)
      assert.equal(c.tires,undefined)
      assert.ok(c.fuel!>0&&c.fuel!<100)
      assert.ok(atCar(c,c.x,c.z+.3,0))
      assert.ok(!atCar(c,c.x,c.z+.7,0))
    }
  }
})

test('two seats, stable banking, coasting and braking stay in sync through previews and a snapshot delta',()=>{
  const {s,p,q,c}=start()
  Object.assign(p,{x:c.x,y:c.y,z:c.z+1.2})
  assert.equal(promptFor(s,p),'Enter vehicle: Motorcycle (0/2)')
  const boarding={...neutral(),actions:['interact' as const]}
  const local=structuredClone(p),boarded=predict(s,local,boarding,dt)
  step(s,{a:boarding},dt)
  assert.deepEqual(c,boarded)
  assert.equal(p.car,c.id)
  assert.ok(!ride(s,q,c,0)&&!ride(s,q,c,2)&&ride(s,q,c,1))
  assert.ok(p.x>q.x&&p.y<q.y)
  const before=structuredClone(s),fuel=c.fuel!
  const launch=54
  for(let k=0;k<launch+39;k++){
    const i={...neutral(),sprint:true,moveZ:k<launch?1:0,moveX:k>=launch-7&&k<launch?-1:0,brake:k>=launch+2}
    const old={...c},predicted=predict(s,local,i,dt),frame=previewMotion(s,p,i,dt,c)
    assert.deepEqual(c,old)
    step(s,{a:i,b:{...neutral(),moveZ:-1,brake:true}},dt)
    assert.deepEqual(c,predicted)
    assert.deepEqual(c,frame.car)
    assert.equal(p.vx,q.vx)
    if(k===launch-1)assert.ok(c.roll!>.1&&c.yaw<Math.PI/2&&c.speed>15)
  }
  assert.ok(c.fuel!<fuel&&!c.speed&&!c.roll&&!c.flip)
  const after=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.deepEqual(after.cars,JSON.parse(JSON.stringify(s.cars)))
  step(s,{a:boarding,b:boarding},dt)
  assert.equal(p.car,'')
  assert.equal(q.car,'')
  assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>.9)
})

test('island straight reaches local speed cap; an empty tank coasts and can be refilled only when stopped',()=>{
  const {s,c,p}=start('br')
  // The motorcycle spawns on a shoulder; measure the road cap in a traffic lane.
  Object.assign(c,{z:1.35,y:ground('br',c.x,1.35)})
  assert.ok(ride(s,p,c,0))
  p.bag.gasCan=1
  const i={...neutral(),sprint:true,moveZ:1}
  for(let k=0;k<240&&c.speed<fleet.motorcycle.max;k++)step(s,{a:i},dt)
  assert.equal(c.speed,fleet.motorcycle.max)
  assert.equal(refuelTarget(s,p),undefined)
  c.fuel=0
  step(s,{a:i},dt)
  assert.ok(c.speed>0&&c.speed<fleet.motorcycle.max)
  c.speed=0
  step(s,{a:i},dt)
  assert.equal(c.speed,0)
  assert.equal(refuelTarget(s,p),c)
})

test('passenger permission follows the actual slot family; denied requests clear buffered actions without removing gear',()=>{
  for(const [id,allowed] of [['flux',true],['bolt',true],['pulse',false],['surge',false],['mist',false]] as const){
    const {s,c,p}=start()
    const slot=id==='bolt'?3:1
    p.slot=slot
    p.slots[slot]=weapon(id)
    assert.ok(ride(s,p,c,1))
    assert.equal(rearSeatAllowed(c,p),allowed)
    const rounds=p.slots[slot]!.ammo
    if(!allowed)p.burst=2
    const i={...neutral(),fire:true,aim:'ads' as const,yaw:c.yaw+.6}
    const local=structuredClone(p)
    predict(s,local,i,dt)
    step(s,{a:i},dt)
    assert.equal(p.slots[slot]!.ammo,rounds-Number(allowed),id)
    assert.equal(p.aim,allowed?'ads':'hip')
    assert.equal(local.aim,p.aim)
    assert.equal(local.slots[slot]!.ammo,p.slots[slot]!.ammo)
    if(!allowed){
      assert.equal(p.burst,0)
      step(s,{a:{...neutral(),actions:['interact']}},dt)
      assert.equal(p.car,'')
      assert.equal(p.slots[slot]!.id,id)
      assert.ok(rearSeatAllowed(s.cars[0],p))
    }
  }
})
