import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,fleet,makeDelta,neutral,predict,previewMotion,step,vehicleTypes,type Car,type Input} from '../src/index.js'
import {ride,settleVehicles} from '../src/movement.js'

const dt=1/30
const go:Input={...neutral(),moveZ:1,sprint:true}
const hold:Input={...go,brake:true}
function strip(kind:Car['kind']='sedan'){
  const s=createGame({mode:'training',seed:3,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const p=s.players[0]
  const c:Car={id:'test',kind,x:-64,z:31,y:3.5,yaw:Math.PI/2,speed:0,hp:fleet[kind].hp,fuel:80}
  s.players=[p]
  s.cars=[c]
  assert.ok(ride(s,p,c,0))
  const run=(i:Input,frames=1,period=dt)=>{
    for(let n=0;n<frames;n++)settleVehicles(s,{p:i},period)
  }
  return {s,p,c,run}
}

test('stationary throttle + boost + foot brake charges once; release only adds a bounded forward pulse',()=>{
  for(const kind of vehicleTypes){
    const launch=(held:number,hz=30)=>{
      const {c,run}=strip(kind)
      run(hold,held*hz,1/hz)
      assert.equal(c.speed,0)
      assert.equal(c.x,-64)
      if(held)assert.ok(c.fuel!<80)
      run(go,hz/2,1/hz)
      const initial=c.speed
      run(go,hz,1/hz)
      assert.equal(c.launch,undefined)
      assert.ok(c.speed<=fleet[kind].max)
      return initial
    }
    const plain=launch(0),full=launch(1.5)
    assert.ok(full>plain*1.1&&full<plain*1.5)
    assert.equal(launch(.2),plain)
    assert.equal(launch(4),full)
    assert.ok(Math.abs(launch(1.5,120)-full)<.1)
  }
})

test('live braking, neutral, switching direction and toggling the parking brake never bank a launch',()=>{
  const {c,run}=strip()
  c.speed=8
  run(hold,4)
  assert.ok(c.speed>0&&!c.launch)
  run(hold,8)
  assert.equal(c.speed,0)
  run(go)
  assert.equal(c.launch,undefined)
  const plain=c.speed
  for(const input of [neutral(),{...go,moveZ:-1},{...hold,sprint:false}]){
    c.speed=0
    run(hold,45)
    run(input)
    assert.equal(c.launch,undefined)
  }
  c.speed=-3
  run(go,4)
  assert.equal(c.speed,0)
  run(go)
  assert.equal(c.speed,plain)
  c.speed=0
  c.handbrake=true
  run(hold,45)
  c.handbrake=false
  run(go)
  assert.equal(c.speed,plain)
  const bike=strip('motorcycle')
  bike.run(hold,45)
  assert.equal(bike.c.launch,undefined)
})

test('cut power, empty fuel, loss of driver or a different occupant invalidates the stage',()=>{
  const {c,p,s,run}=strip()
  run(hold,45)
  c.engineOff=true
  run(hold)
  assert.equal(c.launch,undefined)
  c.engineOff=false
  run(hold,45)
  c.fuel=.001
  run(hold)
  assert.equal(c.fuel,0)
  run(go)
  assert.ok(!c.speed&&!c.launch)
  c.fuel=80
  run(hold,45)
  assert.ok(ride(s,p,c,1))
  run(go)
  assert.ok(!c.speed&&!c.launch)
  for(let n=0;n<30;n++)step(s,{p:neutral()},dt)
  assert.ok(ride(s,p,c,0))
  run(hold,45)
  s.players=[{...p,id:'new'}]
  settleVehicles(s,{new:go},dt)
  assert.equal(c.launch,undefined)
})

test('the wall sweep still rejects travel, kills any pulse, and cannot award a new launch',()=>{
  const {c,run}=strip()
  Object.assign(c,{x:9,z:18})
  run(hold,45)
  run(go,30)
  assert.ok(c.x>10&&c.x<11&&c.speed===0)
  assert.equal(c.launch,undefined)
  run(go,15)
  assert.ok(c.x<11&&!c.launch&&!c.speed)
})

test('on each frame, predicted and fractional launches preserve snapshots and match the driver authority',()=>{
  const {s,p,c}=strip()
  const start=structuredClone(s)
  for(let frame=0;frame<90;frame++){
    const input=frame<45?hold:go
    const before=structuredClone(c)
    const predicted=predict(s,structuredClone(p),input,dt)
    const preview=previewMotion(s,p,input,dt,c)
    assert.deepEqual(c,before)
    step(s,{p:input},dt)
    assert.deepEqual(predicted,c)
    assert.deepEqual(preview.car,c)
    if(frame===43||frame===55){
      const client=applyDelta(start,JSON.parse(JSON.stringify(makeDelta(start,s))))
      assert.deepEqual(client.cars[0].launch,c.launch)
    }
  }
})

test('starting the engine waits for the hold; a blocked return cannot prime a passenger launch',()=>{
  const {s,p,c}=strip()
  const tick=(i:Input)=>step(s,{p:i},dt)
  c.engineOff=true
  tick({...neutral(),seatRequest:1})
  for(let n=0;n<12;n++)tick({...hold,seatRequest:0})
  assert.equal(p.seat,1)
  assert.equal(c.engineOff,true)
  assert.equal(c.launch,undefined)
  for(let n=0;n<19;n++)tick(neutral())
  tick({...hold,seatRequest:0})
  assert.equal(p.seat,0)
  for(let n=1;n<7;n++)tick(hold)
  assert.equal(c.engineOff,true)
  assert.equal(c.launch,undefined)
  tick(hold)
  assert.equal(c.engineOff,undefined)
  assert.ok(c.launch)
  assert.equal(c.speed,0)
  tick({...go,actions:['handbrake']})
  assert.equal(c.handbrake,true)
  assert.equal(c.launch,undefined)
  assert.equal(c.speed,0)
})
