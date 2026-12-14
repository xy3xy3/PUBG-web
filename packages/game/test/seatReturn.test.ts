import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,neutral,predict,step,type Input} from '../src/index.js'
import {ride} from '../src/movement.js'

const dt=1/30
function setup(){
  const s=createGame({mode:'training',seed:45,bots:false,difficulty:'normal',teamSize:1},[{id:'me',name:'One',team:0}])
  const p=s.players[0],car=s.cars[0]
  assert.ok(ride(s,p,car,0))
  const tick=(input:Partial<Input>={})=>step(s,{me:{...neutral(),...input}},dt)
  return {s,p,car,tick}
}

test('returning to the same seat takes one second of simulation, even parked; rejected taps never renew it',()=>{
  const {s,p,car,tick}=setup()
  car.handbrake=true
  tick({seatRequest:1})
  assert.equal(p.seat,1)
  const local=structuredClone(p)
  for(let frame=1;frame<=30;frame++){
    const input={...neutral(),seatRequest:0}
    const before=structuredClone(p)
    predict(s,local,input,dt)
    assert.deepEqual(p,before)
    tick(input)
    assert.equal(p.seat,frame<30?1:0)
    assert.equal(local.seat,p.seat)
    assert.deepEqual(local.seatReturn,p.seatReturn)
  }
  for(let n=0;n<30;n++)tick()
  assert.equal(p.seatReturn,undefined)
})

test('locks are per rider and seat, cycling skips unavailable places, failed choices never block another seat',()=>{
  const {s,p,car,tick}=setup()
  tick({seatRequest:1})
  const other={...structuredClone(p),id:'friend',car:'',motion:'ground' as const}
  s.players.push(other)
  assert.ok(ride(s,other,car,0),'the driver seat remains available to another rider')
  assert.equal(other.seatReturn,undefined)
  tick({seatRequest:2})
  assert.equal(p.seat,2)
  tick({seatRequest:1})
  assert.equal(p.seat,2)
  tick({actions:['seat']})
  assert.equal(p.seat,3)
  tick({actions:['seat']})
  assert.equal(p.seat,3)
  for(let n=0;n<30;n++)tick()
  assert.equal(p.seat,3,'no surprise seat change as the locks expire')
  tick({seatRequest:0})
  assert.equal(p.seat,3)
  assert.equal(p.seatReturn,undefined)
  tick({actions:['seat']})
  assert.equal(p.seat,1)
})

test('exits, changing cars, lost vehicles and wrecks cannot strand a rider behind a stale cooldown',()=>{
  for(const end of ['exit','another','removed','wreck']){
    const {s,p,car,tick}=setup()
    tick({seatRequest:1})
    assert.ok(p.seatReturn)
    if(end==='exit')tick({actions:['interact']})
    if(end==='removed'){s.cars.shift();tick()}
    if(end==='wreck'){car.hp=0;tick()}
    if(end==='another')assert.ok(ride(s,p,s.cars[1],0))
    assert.equal(p.seatReturn,undefined,end)
    if(end==='exit')assert.ok(ride(s,p,car,0))
  }
})
