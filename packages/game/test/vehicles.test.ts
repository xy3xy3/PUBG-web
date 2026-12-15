import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame, neutral, step, predict, promptFor, ground, world, type Input, type State} from '../src/index.js'
import {clear, overlapsCar} from '../src/collision.js'
import {ride} from '../src/movement.js'

const dt=1/30
// The first island now has a longer road shoulder before the eastern beach.
const eastBeach={x:359,z:0,yaw:Math.PI/2}
function arena() {
  const s=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const c=s.cars[0],p=s.players[0]
  Object.assign(p,{x:c.x+1.85,z:c.z})
  return {s,c,p}
}
function advance(s:State,n:number,opts:Partial<Input>) {
  for(let k=0;k<n;k++) step(s,{p:{...neutral(),...opts}},dt)
}

test('passengers stay attached before or after driver updates, seats cannot be double booked',()=>{
  const {s,c,p}=arena()
  const passenger={...structuredClone(p),id:'friend'}
  s.players.unshift(passenger)
  assert.ok(ride(s,p,c,0))
  assert.equal(ride(s,passenger,c,0),false)
  assert.ok(ride(s,passenger,c,1))
  advance(s,30,{moveZ:1})
  assert.ok(c.speed>4)
  assert.equal(passenger.z,p.z)
  assert.equal(passenger.vz,p.vz)
  advance(s,1,{actions:['seat']})
  assert.equal(p.seat,2)
  const coast=c.speed
  advance(s,22,{moveZ:1,brake:true})
  assert.ok(c.speed>0&&c.speed<coast)
  assert.equal(passenger.vz,-c.speed)
})

test('boost and deceleration predict identically and the brake still works',()=>{
  const {s,c,p}=arena(),other=arena()
  ride(s,p,c,0)
  ride(other.s,other.p,other.c,0)
  advance(s,24,{moveZ:1,sprint:true})
  advance(other.s,24,{moveZ:1})
  assert.ok(c.speed>other.c.speed+2&&c.boosting)
  const input=neutral()
  const copy=structuredClone(s)
  const predicted=predict(s,structuredClone(p),input,dt)
  assert.deepEqual(s,copy)
  advance(s,1,input)
  assert.deepEqual(c,predicted)
  const initial=c.speed
  advance(s,13,{})
  assert.ok(!c.boosting&&c.speed<initial&&c.speed>0)
  advance(s,16,{brake:true})
  assert.equal(c.speed,0)
  advance(s,1,{moveZ:1})
  assert.ok(c.speed>0)
})

test('foot brake holds against boost and releases to throttle',()=>{
  for(const direction of [-1,1]){
    const {s,c,p}=arena()
    ride(s,p,c,0)
    c.speed=direction*5
    const input={moveZ:direction,sprint:true}
    advance(s,10,{...input,brake:true})
    assert.equal(c.speed,0)
    assert.ok(!c.boosting&&!c.handbrake)
    advance(s,4,input)
    assert.ok(c.speed*direction>.6)
    assert.equal(c.boosting,direction===1)
  }
})

test('unattended cars keep rolling after exit in either direction until rolling resistance stops them',()=>{
  for(const direction of [-1,1]){
    const {s,c,p}=arena()
    ride(s,p,c,0)
    c.speed=direction*2
    const z=c.z
    advance(s,1,{actions:['interact']})
    assert.equal(p.car,'')
    advance(s,29,{})
    assert.ok(c.speed*direction>1&&(z-c.z)*direction>1.5)
    advance(s,120,{})
    assert.equal(c.speed,0)
  }
})

test('handbrake latches through an exit and re-entry, including a simultaneous exit input',()=>{
  for(const simultaneous of [false,true]){
    const {s,c,p}=arena()
    ride(s,p,c,0)
    c.speed=5
    const z=c.z
    if(!simultaneous)advance(s,1,{actions:['handbrake']})
    advance(s,1,{actions:simultaneous?['handbrake','interact']:['interact']})
    assert.equal(p.car,'')
    advance(s,20,{})
    assert.ok(c.handbrake&&Math.abs(z-c.z)<.5)
    assert.equal(c.speed,0)
    advance(s,1,{actions:['interact']})
    assert.equal(p.car,c.id)
    advance(s,10,{moveZ:1,sprint:true})
    assert.equal(c.speed,0)
    assert.ok(!c.boosting)
    advance(s,1,{actions:['handbrake'],moveZ:1})
    assert.ok(c.speed>0&&!c.handbrake)
  }
})

test('an unoccupied car accelerates down a slope unless parked',()=>{
  for(const parked of [false,true]){
    const s=createGame({mode:'br',seed:3,bots:false,difficulty:'normal',teamSize:1},[
      {id:'p',name:'Pilot',team:0},{id:'v',name:'Rival',team:1}
    ])
    s.time=0
    s.phase='playing'
    const p=s.players[0],c=s.cars[0]
    Object.assign(c,{...eastBeach,y:ground('br',eastBeach.x,eastBeach.z),speed:1})
    ride(s,p,c,0)
    advance(s,1,{moveZ:1})
    assert.ok(c.pitch!<-.3)
    const initial=c.speed
    advance(s,1,{actions:parked?['handbrake','interact']:['interact']})
    assert.equal(p.car,'')
    advance(s,14,{})
    if(parked)assert.equal(c.speed,0)
    else assert.ok(c.speed>initial)
  }
})

test('direct seat requests respect occupancy, and only aiming passengers can fire',()=>{
  const {s,c,p}=arena()
  const other={...structuredClone(p),id:'other'}
  s.players.push(other)
  ride(s,p,c,0)
  ride(s,other,c,2)
  advance(s,1,{seatRequest:2,aim:'ads',fire:true})
  assert.equal(p.seat,0)
  assert.equal(p.aim,'hip')
  assert.equal(p.slots[1]?.ammo,30)
  advance(s,1,{seatRequest:1})
  assert.equal(p.seat,1)
  advance(s,1,{fire:true})
  assert.equal(p.slots[1]?.ammo,30)
  for(const aim of ['shoulder','ads'] as const){
    advance(s,4,{aim,yaw:1})
    advance(s,1,{aim,fire:true,yaw:1})
    assert.equal(p.aim,aim)
    assert.ok(p.x>c.x+1)
  }
  assert.equal(p.slots[1]?.ammo,28)
  assert.equal(c.hp,420)
  advance(s,30,{}) // allow the previously occupied driver seat to reopen
  advance(s,1,{seatRequest:0,aim:'ads'})
  assert.equal(p.aim,'hip')
  assert.equal(p.seat,0)
})

test('every passenger can turn over the roof to either side with synchronized game aim',ctx=>{
  ctx.mock.method(Math,'random',()=>0)
  for(const seat of [1,2,3])for(const sign of [-1,1])for(const aim of ['shoulder','ads'] as const){
    const {s,c,p}=arena()
    Object.assign(c,{x:0,z:11,yaw:0})
    const target=s.players[1]
    Object.assign(target,{x:sign*18,z:c.z+(seat<2?-.47:.62)})
    ride(s,p,c,seat)
    const input={...neutral(),aim,yaw:sign*Math.PI/2,pitch:-.055,fire:true}
    const local=structuredClone(p)
    predict(s,local,input,dt)
    advance(s,1,input)
    assert.equal(p.aim,aim)
    assert.equal(p.yaw,input.yaw)
    assert.equal(local.y,p.y)
    assert.ok(p.y>c.y+.45)
    assert.ok(target.hp<100,'seat '+seat+' aiming '+sign+' '+aim)
    assert.equal(c.hp,420)
    advance(s,1,{})
    assert.equal(p.aim,'hip')
    assert.ok(p.y<c.y)
  }
})

test('fast crashes roll the chassis, block driving and allow exit and recovery',()=>{
  const {s,c,p}=arena()
  Object.assign(c,{x:9,z:18,yaw:Math.PI/2,speed:30})
  ride(s,p,c,0)
  advance(s,4,{moveZ:1,sprint:true})
  assert.ok(c.flip&&Math.abs(c.flip)<Math.PI)
  assert.equal(promptFor(s,p),'Rolling')
  const x=c.x
  advance(s,30,{moveZ:1,sprint:true})
  assert.equal(c.x,x)
  assert.equal(Math.abs(c.flip!),Math.PI)
  assert.equal(c.speed,0)
  assert.ok(!c.boosting&&c.hp>0)
  advance(s,1,{actions:['interact']})
  assert.equal(p.car,'')
  assert.equal(promptFor(s,p),'Right vehicle')
  advance(s,1,{actions:['interact']})
  assert.equal(c.flip,0)
  advance(s,1,{actions:['interact']})
  assert.equal(p.car,c.id)
})

test('a high-speed sustained turn tips the rover but a brief correction does not',()=>{
  const {s,c,p}=arena()
  // Isolate steering roll from collisions: this fixture teleports onto the glider apron.
  s.cars=s.cars.filter(other=>other.kind!=='glider')
  Object.assign(c,{x:-28,z:31,yaw:Math.PI/2,speed:34})
  ride(s,p,c,0)
  advance(s,5,{moveX:1,moveZ:1,sprint:true})
  assert.ok(!c.flip)
  advance(s,30,{moveX:1,moveZ:1,sprint:true})
  assert.ok(c.flip)
})

test('swept vehicle impacts launch the target once, scale with speed and settle',()=>{
  function impact(speed:number){
    const {s,c,p}=arena(),target=s.players[1]
    Object.assign(target,{x:c.x,z:c.z-2.5,y:c.y})
    ride(s,p,c,0)
    c.speed=speed
    const before=structuredClone(s)
    predict(s,structuredClone(p),{...neutral(),moveZ:1},dt)
    assert.deepEqual(s,before)
    advance(s,3,{moveZ:1})
    assert.ok(target.launched&&target.y>c.y)
    const rise=target.vy
    advance(s,44,{brake:true})
    assert.equal(target.motion,'ground')
    assert.ok(!target.launched)
    assert.equal(s.events.filter(e=>e.kind==='hit'&&e.target===target.id).length,1)
    assert.equal(s.events.filter(e=>e.kind==='bodyContact'&&e.target===target.id).length,1)
    assert.ok(!s.events.some(e=>e.kind==='crash'))
    assert.equal(c.hp,420)
    return {rise,hp:target.hp}
  }
  const slow=impact(6),fast=impact(16)
  assert.ok(slow.hp>fast.hp&&slow.rise<fast.rise)
})

test('local vehicle prediction replays steering, braking and reverse without editing snapshots',()=>{
  const {s,c,p}=arena()
  advance(s,1,{actions:['interact']})
  assert.equal(p.seat,0)
  const local=structuredClone(p)
  for(const input of [{moveZ:1,moveX:1},{brake:true},{moveZ:-1}]) {
    for(let n=0;n<18;n++){
      const state=structuredClone(s)
      const car=predict(s,local,{...neutral(),...input},dt)
      assert.deepEqual(state,s)
      advance(s,1,input)
      assert.deepEqual(car,c)
      assert.deepEqual([local.x,local.y,local.z],[p.x,p.y,p.z])
    }
    if(input.brake) assert.equal(c.speed,0)
    else if(input.moveZ===1) assert.ok(c.x>-14 && c.yaw>.2 && c.speed>0)
    else assert.ok(c.speed<0)
  }
})

test('rotated corners, high speed impact and reversing away from a thin fence',()=>{
  const {s,c,p}=arena()
  const fence=world('training').boxes.find(v=>v.kind==='fence' && v.x===13)!
  assert.ok(overlapsCar({...c,x:11,z:18,yaw:Math.PI/4},fence))
  assert.equal(overlapsCar({...c,x:11,z:18,yaw:0},fence),false)
  Object.assign(c,{x:9,z:18,yaw:Math.PI/2,speed:24})
  ride(s,p,c,0)
  advance(s,1,{actions:['interact']})
  assert.equal(p.car,c.id)
  assert.match(promptFor(s,p),/Slow/)
  advance(s,5,{moveZ:1})
  assert.ok(c.hp<420 && s.events.some(e=>e.kind==='crash'))
  assert.ok(c.x<11 && !overlapsCar(c,fence))
  const last=c.x
  advance(s,15,{moveZ:-1})
  assert.ok(c.x<last)
})

test('exiting a blocked door falls back to a clear point without passing through the wall',()=>{
  const {s,c,p}=arena()
  Object.assign(c,{x:14.3,z:18})
  ride(s,p,c,0)
  advance(s,1,{actions:['interact']})
  assert.equal(p.car,'')
  assert.ok(p.x>c.x)
  assert.ok(clear(s,p.x,p.y,p.z,1.82))
})

test('a landing on a parked vehicle stops at the roof instead of falling into its hull',()=>{
  const {s,c,p}=arena()
  Object.assign(p,{x:c.x,z:c.z,y:c.y+6,motion:'chute'})
  advance(s,40,{})
  assert.equal(p.motion,'ground')
  assert.ok(Math.abs(p.y-c.y-1.85)<.01)
})

test('a coastal slope pitches the vehicle, floods in deep water and permits a return swim',()=>{
  const s=createGame({mode:'br',seed:3,bots:false,difficulty:'normal',teamSize:1},[
    {id:'p',name:'Pilot',team:0},{id:'v',name:'Rival',team:1}
  ])
  s.time=0
  s.phase='playing'
  const p=s.players[0],c=s.cars[0]
  Object.assign(c,{...eastBeach,y:ground('br',eastBeach.x,eastBeach.z)})
  ride(s,p,c,0)
  advance(s,15,{moveZ:1})
  assert.ok(c.pitch!<-.3 && Math.abs(c.roll!)>.01)
  assert.ok(Math.abs(c.y-ground('br',c.x,c.z))<.2)
  // Allow up to 4.5 seconds to roll into deep water and settle.
  for(let i=0;i<135&&(!c.flooded||c.speed>=.2);i++)advance(s,1,{moveZ:1})
  assert.ok(c.flooded&&c.x>371&&c.x<378&&c.speed<.2)
  assert.ok(p.air!<15&&p.hp===100)
  advance(s,1,{actions:['interact']})
  assert.equal(p.car,'')
  assert.equal(p.motion,'swim')
  advance(s,115,{moveZ:1,yaw:Math.PI/2})
  assert.equal(p.motion,'swim')
  advance(s,35,{dive:true})
  assert.ok(p.y<-2 && p.air!<15)
  advance(s,36,{})
  assert.ok(p.y>-1.8)
  advance(s,180,{moveZ:1,yaw:-Math.PI/2})
  assert.equal(p.motion,'ground')
  assert.equal(p.y,ground('br',p.x,p.z))
})
