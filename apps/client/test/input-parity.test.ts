import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {createGame,makeDelta,NETWORK_HZ,SNAPSHOT_TICKS,step,weapon,
  type ClientPacket,type Player,type ServerPacket} from '@rift/game'
import {parseInput} from '../../server/src/validation.js'
import {Controls,preferences} from '../src/controls.js'
import {LocalFrames} from '../src/frames.js'
import {Network} from '../src/network.js'
import {ViewModel,type Models} from '../src/scene/pilot.js'

const dt=1/NETWORK_HZ
const json=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
const digest=(p:Player)=>({
  slot:p.slot,ammo:p.slots.map(w=>w?.ammo),aim:p.aim,task:p.task?.kind,remaining:p.task?.time,
  chain:p.chain,recoil:p.recoil,drift:p.drift,elapsed:p.sinceShot,cooldown:p.cooldown
})

function arena(id:string){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:4},
    [{id:'local',team:0,name:'QA'}])
  // Keep only the input owner. World hits and their random visual effects are
  // authoritative, not part of the client prediction contract.
  s.players.length=1
  s.loot=[]
  s.players[0].slots[1]=weapon(id)
  return s
}

// Feed the same sequence through local simulation, server input validation,
// and a client replaying still-pending inputs after delayed acknowledgements.
function replay(id:string,hz:number,clock:{ms:number}){
  const offline=arena(id),server=structuredClone(offline),frames=new LocalFrames()
  const local=offline.players[0],remote=server.players[0]
  const keys=new Controls({...preferences(),aimStyle:'separate'})
  keys.player=()=>local
  const net=new Network()
  net.id=local.id
  net.connected=true
  const wire=net as unknown as {send:(m:ClientPacket)=>void;receive:(m:ServerPacket)=>void}
  const packets:ClientPacket[]=[]
  wire.send=packet=>packets.push(json(packet))
  let snapshot=structuredClone(server),delayed:ServerPacket|undefined
  wire.receive({type:'state',ack:0,ping:60,state:json(snapshot)})
  const trace:ReturnType<typeof digest>[]=[]
  const initialAmmo=local.slots[1]!.ammo
  const taps=local.slots[1]!.mode==='single'
  let tick=0
  const tap=(code:string)=>{
    keys.route(code,true,clock.ms-2)
    keys.route(code,false,clock.ms-1)
  }
  // Integer frame-to-tick conversion includes non-integral 144/30 cadence.
  for(let frame=1;frame<=hz*10;frame++){
    clock.ms=1000+frame*1000/hz
    const due=Math.floor(frame*NETWORK_HZ/hz)
    while(tick<due){
      tick++
      if(tick===1)keys.route('Mouse2',true,clock.ms-3)
      if(taps){
        if(tick<=160 && (tick-1)%8===0)tap('Mouse0')
      }else{
        if(tick===1)keys.route('Mouse0',true,clock.ms)
        if(tick===61)keys.route('Mouse0',false,clock.ms)
      }
      if(tick===175)keys.route('Mouse2',false,clock.ms)
      if(tick===181)tap('Digit3')
      if(tick===211)tap('Mouse0')
      if(tick===271)tap('Digit1')
      const input=keys.sample(false,clock.ms)
      frames.capture(offline)
      step(offline,{local:input},dt)
      net.tick(input)
      const sent=packets.shift()
      assert.ok(sent?.type==='input' && sent.seq===tick)
      const parsed=parseInput(sent.input)
      assert.ok(parsed)
      step(server,{local:parsed},dt)
      const current=digest(local)
      assert.deepEqual(digest(remote),current,'server tick '+tick)
      trace.push(current)
      if(tick%SNAPSHOT_TICKS===0){
        if(delayed)wire.receive(delayed)
        delayed=json({type:'delta',ack:tick,ping:60,delta:makeDelta(snapshot,server)})
        snapshot=structuredClone(server)
      }
    }
    const carry=(frame*NETWORK_HZ%hz)/hz*dt
    const rendered=frames.sample(offline,carry,local.id).players[0]
    const predicted=net.sample(carry,clock.ms,keys.movement())!.players[0]
    assert.deepEqual(digest(predicted),digest(rendered),id+' '+hz+' Hz frame '+frame)
  }
  assert.ok(delayed)
  wire.receive(delayed)
  assert.deepEqual(digest(net.state!.players[0]),digest(remote))
  const events=(s:typeof server)=>s.events.filter(e=>e.kind==='shot').map(e=>({time:e.time,item:e.item}))
  const emitted=events(server)
  assert.deepEqual(events(offline),emitted)
  assert.deepEqual(events(net.state!),emitted)
  assert.ok(emitted.length>=21)
  assert.equal(emitted[0].time,dt)
  for(const index of [0,19]){
    const event=emitted[index]
    const frame=trace[Math.round(event.time/dt)-1]
    assert.equal(event.item,id)
    assert.equal(frame.ammo[1],initialAmmo-index-1)
    assert.equal(frame.elapsed,0)
  }
  assert.equal(emitted.filter(e=>e.item===id).length,initialAmmo-local.slots[1]!.ammo)
  assert.equal(emitted.filter(e=>e.item!==id).length,1,'one brief tap after the switch')
  assert.equal(trace[0].aim,'ads')
  assert.equal(trace[0].chain,1)
  assert.equal(trace[179].chain,0)
  assert.equal(trace[180].slot,3)
  assert.equal(trace[180].aim,'hip')
  assert.equal(trace[180].recoil,0)
  assert.equal(trace[180].drift,0)
  assert.equal(trace[210].chain,1)
  assert.equal(trace[269].chain,0)
  assert.equal(trace[269].recoil,0)
  assert.equal(trace[269].drift,0)
  assert.equal(trace.at(-1)!.slot,1)
  return trace
}

for(const id of ['pulse','forge','prism'])test(id+' input and delayed replay agree at 30/60/144 Hz',t=>{
  const clock={ms:1000}
  t.mock.method(performance,'now',()=>clock.ms)
  const expected=replay(id,30,clock)
  for(const hz of [60,144]){
    clock.ms=1000
    assert.deepEqual(replay(id,hz,clock),expected)
  }
})

test('foreground animation never feeds a cosmetic offset back into simulation',()=>{
  const state=arena('pulse'),p=state.players[0]
  const controls=new Controls(preferences())
  controls.route('Mouse0',true)
  step(state,{local:controls.sample()},dt)
  const before=structuredClone(p)
  const mesh=new T.Mesh()
  const view=new ViewModel({get:()=>new T.Mesh(),tool:()=>mesh,cell:()=>null,tailor(){} } as unknown as Models)
  const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
  view.render(renderer,p,1.5,0,dt,state.time)
  const initial=mesh.parent!.matrixWorld.clone()
  for(let frame=1;frame<=24;frame++)view.render(renderer,p,1.5,frame/24,1/144,state.time+frame/144)
  assert.ok(!initial.equals(mesh.parent!.matrixWorld))
  assert.deepEqual(p,before)
})
