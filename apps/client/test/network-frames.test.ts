import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,createSandboxGame,setSandboxFlight,sandboxLift,landingHeight,makeDelta,neutral,step,NETWORK_HZ,type ServerPacket} from '@rift/game'
import {Network} from '../src/network.js'
import {Controls,preferences} from '../src/controls.js'

const tick=1/NETWORK_HZ
function fixture(mode:'training'|'br'='training'){
  const net=new Network()
  net.id='local'
  net.connected=true
  const state=createGame({mode,bots:false,difficulty:'normal',teamSize:1,seed:14},
    [{id:net.id,name:'Player',team:0}])
  const wire=net as unknown as {receive:(m:ServerPacket)=>void;send:()=>void}
  wire.send=()=>{}
  let snapshot=structuredClone(state)
  wire.receive({type:'state',state:snapshot,ack:0,ping:40})
  const deliver=(ack:number)=>{
    const next=structuredClone(state)
    wire.receive({type:'delta',delta:makeDelta(snapshot,next),ack,ping:40})
    snapshot=next
  }
  return {net,state,deliver}
}

for(const hz of [60,120])test(hz+' Hz online steps never repeat movement or animation time between jittered packets',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const {net,state,deliver}=fixture()
  const forward={...neutral(),moveZ:1}
  let prev=0,time=0,seq=0
  const frames=hz/NETWORK_HZ
  for(let i=0;i<hz*4;i++){
    now=1000+i*1000/hz
    if(i%frames===0){
      seq++
      net.tick(forward)
      step(state,{local:forward},tick)
      if(seq%2===0){
        now+=seq%4?6:-6
        deliver(seq)
        now=1000+i*1000/hz
      }
    }
    const frame=net.sample((i%frames)/hz,now,forward)!
    if(i>hz){
      const speed=(prev-frame.players[0].z)*hz
      assert.ok(speed>2.98&&speed<3.01,'unexpected visual speed '+speed)
      assert.ok((frame.time-time)*hz>.9&&(frame.time-time)*hz<1.1)
    }
    prev=frame.players[0].z
    time=frame.time
  }
})

test('sub-tick input reacts immediately without consuming actions or moving the baseline',()=>{
  const {net}=fixture()
  const controls=new Controls(preferences())
  controls.route('KeyD',true)
  controls.route('KeyE',true)
  controls.route('KeyX',true)
  const original=structuredClone(net.state)
  const before=net.sample(0,500,neutral())!.players[0]
  const between=net.sample(tick/2,516,controls.movement())!.players[0]
  assert.ok(between.x>before.x&&between.lean>0)
  const input=controls.sample()
  assert.deepEqual(input.actions,['holster'])
  assert.deepEqual(net.state,original)
  const turn=net.sample(tick/2,517,{...neutral(),moveX:-1})!.players[0]
  assert.ok(turn.x<before.x)
  assert.deepEqual(net.state,original)
})

test('the first render after loading uses the latest match time and a stall cannot extrapolate indefinitely',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const {net,state,deliver}=fixture()
  for(let i=0;i<60;i++){
    now+=tick*2000
    state.time+=tick*2
    deliver(0)
  }
  assert.equal(net.sample(0,now,neutral())!.time,state.time)
  for(let n=0;n<40;n++)now+=16,net.sample(0,now,neutral())
  assert.ok(net.sample(0,now,neutral())!.time<=state.time+.15)
})

test('a moving driver gets a continuous camera between ticks and switching seats cancels the driver preview',()=>{
  const {net,state,deliver}=fixture()
  const p=state.players[0],car=state.cars[0]
  Object.assign(p,{car:car.id,motion:'drive',x:car.x,z:car.z})
  car.speed=6
  state.time+=tick*2
  deliver(0)
  const input={...neutral(),moveZ:1}
  const first=net.sample(0,500,input)!
  const mid=net.sample(tick*.5,516,input)!
  net.tick(input)
  const end=net.sample(0,533,input)!
  assert.ok(mid.cars[0].z<first.cars[0].z)
  assert.ok(Math.abs(mid.cars[0].z-(first.cars[0].z+end.cars[0].z)/2)<1e-6)
  net.tick({...neutral(),seatRequest:1})
  const passenger=net.sample(tick*.5,550,input)!
  assert.equal(passenger.players[0].seat,1)
  assert.equal(passenger.cars[0].z,car.z)
})

test('network preview keeps the rear buggy passenger on the moving centreline',()=>{
  const {net,state,deliver}=fixture()
  const p=state.players[0],c=state.cars.find(c=>c.kind==='buggy')!
  Object.assign(p,{car:c.id,seat:1,motion:'drive',yaw:c.yaw+Math.PI})
  state.time+=tick*2
  deliver(0)
  for(let k=0;k<6;k++){
    c.x+=.12;c.yaw+=.1
    state.time+=tick*2
    deliver(0)
    const sample=net.sample(tick*.5,500+k*66,neutral())!
    const u=sample.players[0],v=sample.cars.find(a=>a.id===c.id)!
    const dx=u.x-v.x,dz=u.z-v.z
    assert.ok(Math.abs(dx*Math.cos(v.yaw)+dz*Math.sin(v.yaw))<1e-6)
    assert.ok(dz*Math.cos(v.yaw)-dx*Math.sin(v.yaw)>.6)
  }
})

test('a fresh snapshot cannot leak a remote crouch ahead of the delayed body pose',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const {net,state,deliver}=fixture()
  for(let i=0;i<4;i++){
    now+=tick*2000
    state.time+=tick*2
    deliver(0)
    net.sample(0,now,neutral())
  }
  const remote=state.players[1]
  remote.stance='crouch'
  remote.stanceTransition={crouch:0,prone:0,elapsed:.06,duration:.24}
  now+=tick*2000
  state.time+=tick*2
  deliver(0)
  const first=net.sample(0,now,neutral())!.players[1]
  assert.equal(first.stance,'crouch','authoritative pose arrived in the fresh snapshot')
  assert.deepEqual(first.stanceVisual,{crouch:0,prone:0},'presentation has not reached the new pose')
  now+=tick*2000
  state.time+=tick*2
  remote.stanceTransition={...remote.stanceTransition,elapsed:.126}
  deliver(0)
  const later=net.sample(0,now,neutral())!.players[1]
  assert.ok((later.stanceVisual?.crouch??0)>0)
})


test('online landing gives the controls the final steering tick exactly once',()=>{
  const {net,state,deliver}=fixture('br'),p=state.players[0],c=new Controls(preferences())
  Object.assign(p,{motion:'chute',x:0,z:0,y:landingHeight(state,0,0)+.02,vy:-4.9,deploy:1,
    wing:{turn:0,bank:0,swing:0,rate:0,trim:0}})
  state.phase='playing'
  state.time=1
  deliver(0)
  c.yaw=.8
  c.followWing(p)
  const i={...neutral(),yaw:c.yaw,moveX:1}
  const heading=net.tick(i)
  step(state,{local:i},tick)
  assert.equal(p.motion,'ground')
  assert.ok(heading!==undefined&&heading>.025)
  assert.ok(Math.abs(heading-(p.yaw-i.yaw))<1e-8)
  c.landWing(heading)
  deliver(1)
  c.followWing(net.sample(0,550,c.movement())!.players[0])
  assert.equal(c.sample().yaw,p.yaw)
  assert.equal(net.tick(c.movement()),undefined)
})

test('room flight replays held axes and interpolates without gravity or snapshot writes',()=>{
  const net=new Network()
  net.id='pilot'
  net.connected=true
  const wire=net as unknown as {receive:(m:ServerPacket)=>void;send:()=>void}
  wire.send=()=>{}
  const client={id:net.id,name:'Pilot',team:0}
  const state=createSandboxGame({mode:'br',bots:false,difficulty:'normal',teamSize:4,seed:14},[client])
  assert.ok(setSandboxFlight(state,true,client.id))
  state.sandbox={flying:[client.id],counts:{vehicle:0,weapon:0,npc:0}}
  const keyframe=structuredClone(state)
  wire.receive({type:'state',state:keyframe,ack:0,ping:40})
  const start=state.players[0].y
  const up={...neutral(),moveX:1,brake:true}
  const half=net.sample(tick/2,500,up)!.players[0]
  net.tick(up)
  sandboxLift(state,1,client.id)
  step(state,{[client.id]:up},tick)
  const pilot=state.players[0]
  const end=net.sample(0,516,up)!.players[0]
  assert.ok(half.y>start && half.y<pilot.y)
  assert.equal(end.x,pilot.x)
  assert.equal(end.y,pilot.y)
  assert.equal(net.state!.players[0].y,start)
  const down={...neutral(),dive:true}
  net.tick(down)
  wire.receive({type:'delta',delta:makeDelta(keyframe,state),ack:1,ping:40})
  assert.ok(Math.abs(net.sample(0,550,down)!.players[0].y-start)<1e-6)
  assert.equal(net.state!.players[0].y,pilot.y)
})
