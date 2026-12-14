import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,makeDelta,neutral,predict,step,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'

const dt=1/30
function setup(){
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},
    [{id:'a',name:'Driver',team:0},{id:'b',name:'Friend',team:0}])
  const [p,b]=s.players,c=s.cars[0]
  c.speed=8
  c.fuel=45
  assert.ok(ride(s,p,c,0)&&ride(s,b,c,1))
  const tick=(a:Partial<Input>={},b:Partial<Input>={})=>step(s,{a:{...neutral(),...a},b:{...neutral(),...b}},dt)
  return {s,p,b,c,tick}
}

test('ignition stops powered acceleration and fuel, leaves rolling, steering and braking active',()=>{
  const {s,p,c,tick}=setup()
  const off={...neutral(),actions:['engine'] as const,moveZ:1,sprint:true}
  const input={...off,actions:[...off.actions]}
  const before=structuredClone(s),clone=structuredClone(p)
  const simulated=predict(s,clone,input,dt)
  assert.deepEqual(s,before)
  tick(input)
  assert.equal(c.engineOff,true)
  assert.ok(c.speed>7&&c.speed<8)
  assert.equal(c.fuel,45)
  assert.equal(c.boosting,false)
  assert.deepEqual(c,simulated)
  assert.equal(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))!.cars[0].engineOff,true)
  const oldHeading=c.yaw
  for(let n=0;n<8;n++)tick({moveX:1,moveZ:1,sprint:true})
  assert.notEqual(c.yaw,oldHeading)
  assert.equal(c.fuel,45)
  for(let n=0;n<30&&c.speed>0;n++)tick({brake:true})
  assert.equal(c.speed,0)
  tick({actions:['engine'],moveZ:1,sprint:true})
  assert.equal(c.engineOff,undefined)
  assert.ok(c.speed>0&&c.fuel!<45&&c.boosting)
  assert.equal(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))!.cars[0].engineOff,undefined)
})

test('only the driver can toggle a road engine, never a bike, flight, watercraft or settled wreck',()=>{
  const {c,tick}=setup()
  tick({},{actions:['engine']})
  assert.equal(c.engineOff,undefined)
  for(const kind of ['bike','raft','boat','glider'] as const){
    c.kind=kind
    tick({actions:['engine']})
    assert.equal(c.engineOff,undefined,kind)
  }
  c.kind='rover'
  c.flip=Math.PI
  tick({actions:['engine']})
  assert.equal(c.engineOff,undefined)
  assert.equal(c.recovering,undefined)
})

test('a one-tick forward seat tap never starts the engine, but an intentional hold starts it under brake',()=>{
  const {c,p,b,tick}=setup()
  c.speed=0
  c.engineOff=true
  // Park and switch the first driver into an empty rear seat.
  tick({seatRequest:2})
  assert.equal(p.seat,2)
  tick({},{seatRequest:0,moveZ:1,brake:true})
  assert.equal(b.seat,0)
  for(let j=0;j<30;j++)tick()
  assert.equal(c.engineOff,true)
  for(let j=0;j<7;j++)tick({},{moveZ:1,brake:true})
  assert.equal(c.engineOff,true)
  tick({},{moveZ:1,brake:true})
  assert.equal(c.engineOff,undefined)
  assert.equal(c.speed,0)
  tick({},{moveZ:1})
  assert.ok(c.speed>0)
})

test('an engine cut while holding forward requires release; missing movement is not a release',()=>{
  const {s,p,c,tick}=setup()
  c.speed=0
  tick({actions:['engine'],moveZ:1,brake:true})
  for(let j=0;j<20;j++)tick({moveZ:1,brake:true})
  tick({movementGap:true})
  for(let j=0;j<20;j++)tick({moveZ:1,brake:true})
  assert.equal(c.engineOff,true)
  tick()
  for(let j=0;j<7;j++)tick({moveZ:1,brake:true})
  const in8={...neutral(),moveZ:1,brake:true}
  const simulated=predict(s,structuredClone(p),in8,dt)
  const before=structuredClone(s)
  tick(in8)
  assert.equal(c.engineOff,undefined)
  assert.deepEqual(simulated,c)
  assert.deepEqual(applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))?.cars[0],c)
})

test('releasing Z, passing time, or crossing a speed threshold never restarts a coasting motor',()=>{
  for(const speed of [0,6,22]){
    const {c,tick}=setup()
    c.speed=speed
    tick({actions:['engine']})
    for(let n=0;n<75;n++)tick()
    assert.equal(c.engineOff,true,'no synthetic ignition at speed '+speed)
    const was=c.speed
    for(let n=0;n<7;n++)tick({moveZ:1,brake:true})
    assert.equal(c.engineOff,true)
    tick({moveZ:1,brake:true})
    assert.equal(c.engineOff,undefined)
    assert.ok(Math.abs(c.speed)<=Math.abs(was), `braked from ${was} to ${c.speed}`)
  }
})
