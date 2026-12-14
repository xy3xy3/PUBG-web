import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bikeShape,createGame,fleet,hasMotor,hasRoadTires,neutral,predict,previewMotion,promptFor,
  refuelTarget,step,terrainRoadHeight,type Car,type Input
} from '../src/index.js'
import {atCar,obstructed} from '../src/collision.js'
import {advanceBike} from '../src/mountainBike.js'
import {ride} from '../src/movement.js'
import {hurtTire} from '../src/tires.js'
import {trunkCapacity} from '../src/trunk.js'

const dt=1/30
function fixture(){
  const s=createGame({mode:'training',seed:13,difficulty:'normal',bots:false,teamSize:1},
    [{id:'p',team:0,name:'Pilot'},{id:'q',team:1,name:'Visitor'}])
  const [p,q]=s.players
  const c:Car={kind:'bike',id:'bike:1',x:29,z:34,y:terrainRoadHeight(s,29,34),yaw:0,speed:0,hp:fleet.bike.hp}
  s.cars=[c]
  Object.assign(p,{x:30,z:c.z,y:terrainRoadHeight(s,30,c.z),yaw:1.2,pitch:.13})
  const tick=(input:Partial<Input>)=>step(s,{p:{...neutral(),...input}},dt)
  return {p,q,s,c,tick}
}

test('one seat, no fuel or trunk, and a compact footprint that turns with the frame',()=>{
  const {s,p,q,c,tick}=fixture()
  assert.equal(promptFor(s,p),'Enter vehicle: Mountain bike (0/1)')
  assert.ok(!hasMotor(c)&&!hasRoadTires(c))
  assert.equal(trunkCapacity(c),0)
  p.bag.gasCan=1
  assert.equal(refuelTarget(s,p),undefined)
  hurtTire(c,0,90)
  assert.equal(c.tires,undefined)
  assert.ok(atCar(c,c.x,c.z+.9,0))
  assert.ok(!atCar(c,c.x+.5,c.z,0))
  assert.ok(!atCar({...c,yaw:Math.PI/2},c.x,c.z+.9,0))
  const input={...neutral(),actions:['interact'] as Input['actions'],moveZ:1}
  const local=structuredClone(p),predicted=predict(s,local,input,dt)
  assert.equal(p.car,'')
  assert.equal(c.speed,0)
  tick(input)
  assert.equal(p.car,c.id)
  assert.deepEqual(predicted,c)
  assert.deepEqual([local.yaw,local.x,local.y,local.z],[p.yaw,p.x,p.y,p.z])
  assert.equal(ride(s,q,c,0),false)
  assert.equal(ride(s,q,c,1),false)
  tick({actions:['interact']})
  assert.equal(p.car,'')
  assert.ok(!atCar(c,p.x,p.z,.32))
})

test('two wheel support and the server, replay and a fractional preview agree without touching live input',()=>{
  const {s,p,c,tick}=fixture()
  assert.ok(ride(s,p,c,0))
  let maxPitch=0,travel=0
  for(let n=0;n<120;n++){
    const i={...neutral(),moveZ:n<90?1:0,moveX:n>10&&n<24 ? .12 : 0,brake:n>=90}
    const before=structuredClone(c),local=structuredClone(p)
    const replay=predict(s,local,i,dt)
    const projected=previewMotion(s,p,i,dt,c)
    assert.deepEqual(c,before)
    tick(i)
    assert.deepEqual(replay,c)
    assert.deepEqual(projected.car,c)
    assert.deepEqual([local.x,local.y,local.z],[p.x,p.y,p.z])
    maxPitch=Math.max(maxPitch,Math.abs(c.pitch??0))
    travel+=Math.abs(c.speed)*dt
    const {hub}=bikeShape
    for(const sign of [-1,1]){
      const ground=terrainRoadHeight(s,c.x+sign*hub*Math.sin(c.yaw),c.z-sign*hub*Math.cos(c.yaw))
      assert.ok(Math.abs(ground-(c.y+sign*hub*Math.tan(c.pitch??0)))<1e-5)
    }
  }
  assert.ok(maxPitch>.001&&travel>8)
  assert.equal(c.speed,0)
  assert.equal(c.fuel,undefined)
  assert.ok(!obstructed(s,c))
})

test('pedal cadence and boost support distinct speeds; unattended bikes coast to rest',()=>{
  const {p,s,c}=fixture()
  p.car=c.id
  const top=(boost:number,tap=false)=>{
    p.boost=boost
    const bike={...c}
    for(let n=0;n<190;n++){
      if(bike.z<10)bike.z=c.z
      advanceBike(s,bike,p,{...neutral(),moveZ:tap&&n%7===1?0:1},dt)
    }
    return bike
  }
  const still=top(0),boosted=top(40),pedaled=top(0,true)
  assert.equal(still.speed,fleet.bike.cruise)
  assert.equal(boosted.speed,54/3.6)
  assert.ok(pedaled.speed>boosted.speed&&pedaled.speed<=fleet.bike.max)
  for(let n=0;n<100;n++)advanceBike(s,still,undefined,undefined,dt)
  assert.equal(still.speed,0)
  assert.equal(still.pedaling,false)
})

test('a bike stops before people or an occupied parking space without applying motor collision effects',()=>{
  const {s,p,c,q}=fixture()
  p.car=c.id
  const health=q.hp
  Object.assign(q,{x:c.x,z:c.z-4,y:terrainRoadHeight(s,c.x,c.z-4)})
  c.speed=fleet.bike.max
  advanceBike(s,c,p,{...neutral(),moveZ:1},.36)
  assert.equal(c.speed,0)
  assert.ok(c.z>q.z+1)
  assert.equal(q.hp,health)
  assert.equal(c.hp,fleet.bike.hp)
  const parked={...c,id:'bike:2',z:c.z-4}
  s.cars.push(parked)
  q.x+=10
  assert.ok(!obstructed(s,c))
  c.speed=9
  advanceBike(s,c,p,{...neutral(),moveZ:1},.4)
  assert.equal(c.speed,0)
  assert.ok(!obstructed(s,c))
})

test('a missing server sample does not count as a skillful second pedal stroke',()=>{
  const {p,s,c}=fixture()
  p.car=c.id
  const i={...neutral(),moveZ:1}
  advanceBike(s,c,p,i,dt)
  const first=c.cadence!
  advanceBike(s,c,p,{...neutral(),movementGap:true},dt)
  advanceBike(s,c,p,i,dt)
  assert.ok(c.cadence!<first)
  advanceBike(s,c,p,neutral(),dt)
  advanceBike(s,c,p,i,dt)
  assert.ok(c.cadence!>first)
})

test('a bunny hop pitches up, clears both tire contacts on a grade and lands back on the slope',()=>{
  const {p,s,c,tick}=fixture()
  c.z=26
  assert.ok(ride(s,p,c,0))
  c.speed=6
  let maxLift=0,maxUp=0,minDown=0,maxGrade=0
  for(let n=0;n<30;n++){
    tick({moveZ:1,actions:n===0?['jump']:n===7?['interact']:[]})
    assert.equal(p.car,c.id)
    const {hub}=bikeShape,front=terrainRoadHeight(s,c.x,c.z-hub),rear=terrainRoadHeight(s,c.x,c.z+hub)
    const lift=c.y-(front+rear)/2,grade=Math.atan2(front-rear,2*hub)
    const angle=(c.pitch??0)-grade
    maxGrade=Math.max(maxGrade,Math.abs(grade))
    maxLift=Math.max(maxLift,lift)
    maxUp=Math.max(maxUp,angle)
    minDown=Math.min(minDown,angle)
    if(n>=23)assert.ok(!c.airborne&&!c.climb&&Math.abs(lift)<1e-6&&Math.abs(angle)<1e-6)
  }
  assert.ok(maxGrade>.001&&maxLift>.63&&maxLift<.71&&maxUp>.08&&minDown<-.035)
  assert.ok(c.z<21&&c.speed>0)
})

test('holding jump, missing input and early taps cannot chain hops; a fresh edge after recovery can',()=>{
  const {p,s,c,tick}=fixture()
  assert.ok(ride(s,p,c,0))
  const jump=()=>tick({actions:['jump']})
  jump()
  for(let n=0;n<27;n++)tick({})
  assert.ok(!c.airborne&&c.bikeHop)
  for(let n=0;n<60;n++)jump()
  assert.ok(!c.airborne&&!c.bikeHop)
  tick({movementGap:true})
  jump()
  assert.ok(!c.airborne)
  tick({})
  jump()
  assert.ok(c.airborne)
})

test('a bicycle hitting a parked vehicle during a hop stops and settles without clipping through it',()=>{
  const {p,s,c,tick}=fixture()
  assert.ok(ride(s,p,c,0))
  const parked={...c,id:'parked',z:c.z-5}
  s.cars.push(parked)
  c.speed=12
  tick({moveZ:1,actions:['jump']})
  assert.ok(c.airborne)
  for(let n=0;n<45;n++)tick({})
  assert.equal(c.speed,0)
  assert.ok(c.z>parked.z+1.7&&c.z<33&&!obstructed(s,c))
  assert.ok(!c.airborne&&!c.bikeHop)
  const {hub}=bikeShape
  assert.ok(Math.abs(c.y-(terrainRoadHeight(s,c.x,c.z-hub)+terrainRoadHeight(s,c.x,c.z+hub))/2)<1e-6)
})
