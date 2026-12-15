// node --import tsx scripts/interest-sample.ts [peers=2] [seconds=0 (full match)] [keyframeEvery=0]
// Paired real loopback WebSockets, synthetic drivers and a single accelerated
// BR simulation. These are NOT WAN, browser or player input latency results.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket,WebSocketServer} from 'ws'
import {BR_CAPACITY,applyDelta,createGame,NETWORK_HZ,neutral,SNAPSHOT_TICKS,step,type Input,type ServerPacket,type State} from '@rift/game'
import {broadcast,type Subscriber} from '../apps/server/src/broadcast.js'

const [count=2,seconds=0,keyframeEvery=0]=process.argv.slice(2).map(Number)
assert([count,seconds,keyframeEvery].every(n=>Number.isInteger(n)&&n>=0)&&count>=1&&count<=BR_CAPACITY&&seconds<=600&&keyframeEvery<=600,
  'Use 1–'+BR_CAPACITY+' peers and non-negative integer seconds (0 = full match; 0 = no forced keyframes)')
const seed=42
const humans=Array.from({length:count},(_,team)=>({id:'h'+team,name:'Pilot'+team,team}))
const server=new WebSocketServer({host:'127.0.0.1',port:0,perMessageDeflate:false})
const clients:WebSocket[]=[]
const round=(n:number)=>Math.round(n*1000)/1000
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
const p95=(a:number[])=>a.length?round([...a].sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]):null
type Packet=Extract<ServerPacket,{type:'state'|'delta'}>

async function connect(port:number,local:boolean){
  const peers:Subscriber[]=[]
  const readers:{client:WebSocket;id:string;full:number[];patch:number[];age:number[];state?:State}[]=[]
  for(const {id,team} of humans){
    const accepted=once(server,'connection')
    const client=new WebSocket('ws://127.0.0.1:'+port)
    clients.push(client)
    const [[socket]]=await Promise.all([accepted,once(client,'open')])
    peers.push({socket,member:{team,connected:true,id:local?id:undefined},forceFull:true,ping:0,ack:0})
    readers.push({client,id,full:[],patch:[],age:[]})
  }
  let prev:State|null=null
  const cpu:number[]=[]
  async function send(s:State,tick:number,recover:boolean){
    for(const peer of peers){
      peer.ack=tick
      if(recover)peer.forceFull=true
    }
    const arrivals=readers.map(r=>once(r.client,'message',{signal:AbortSignal.timeout(10_000)}).then(([data])=>({data,arrival:performance.now(),r})))
    const now=performance.now()
    prev=broadcast(prev,s,peers)
    cpu.push(performance.now()-now)
    // A lockstep sample never silently skips a receiver or stalls forever.
    assert(!peers.some(p=>p.forceFull),'unexpected backpressure in lockstep')
    for(const {r,data,arrival} of await Promise.all(arrivals)){
      const packet:Packet=JSON.parse(data.toString())
      assert.equal(packet.ack,tick)
      r.age.push(arrival-now)
      if(packet.type==='state'){
        r.full.push(data.length)
        r.state=packet.state
      }else{
        r.patch.push(data.length)
        r.state=applyDelta(r.state!,packet.delta)
      }
      assert.equal(r.state.time,s.time)
    }
  }
  function report(duration:number){
    const seats=readers.map(r=>{
      const bytes=sum(r.full)+sum(r.patch)
      return {id:r.id,bytes,KiBPerSimSecond:round(bytes/1024/duration),keyframes:r.full.length,firstBytes:r.full[0],
        keyframeBytes:sum(r.full),deltas:r.patch.length,deltaBytes:sum(r.patch),deltaP95Bytes:p95(r.patch),deliveryP95Ms:p95(r.age)}
    })
    return {seats,roomBytes:sum(seats.map(s=>s.bytes)),broadcastP95Ms:p95(cpu)}
  }
  return {send,report,readers}
}

const saved=Math.random
let random=seed
try{
  await once(server,'listening')
  const addr=server.address()
  assert(addr&&typeof addr!=='string')
  const reference=await connect(addr.port,false),local=await connect(addr.port,true)
  Math.random=()=>((random=Math.imul(1664525,random)+1013904223)>>>0)/4294967296
  const s=createGame({mode:'br',teamSize:1,bots:true,difficulty:'normal',seed},humans)
  const start=s.time
  let tick=0,frame=0
  async function sample(){
    const recover=keyframeEvery>0&&tick>0&&tick%(keyframeEvery*NETWORK_HZ)===0
    // Alternate send order. The same simulated state drives both sockets.
    for(const side of ++frame%2?[reference,local]:[local,reference])await side.send(s,tick,recover)
    if(tick%NETWORK_HZ&&s.phase!=='over'&&!recover)return
    for(const [index,r] of local.readers.entries()){
      const {loot,...rest}=r.state!,{loot:global,...common}=reference.readers[index].state!
      assert.deepEqual(rest,common)
      const p=rest.players.find(p=>p.id===r.id)!
      const ids=new Map(loot.map(l=>[l.id,l]))
      for(const l of global){
        if(l.container||!p.alive||p.motion!=='plane'&&Math.hypot(l.x-p.x,l.z-p.z)<=104)
          assert.deepEqual(ids.get(l.id),l)
      }
      const source=new Map(global.map(l=>[l.id,l]))
      for(const l of loot)assert.deepEqual(l,source.get(l.id))
    }
  }
  await sample()
  while(s.phase!=='over'&&(!seconds||tick<seconds*NETWORK_HZ)){
    assert(tick<600*NETWORK_HZ,'simulation did not finish')
    const inputs:Record<string,Input>={}
    for(const {id,team} of humans){
      const p=s.players.find(p=>p.id===id)!
      const input=inputs[id]=neutral()
      if(p.motion==='plane'&&s.time>=3+team%10)input.actions.push('jump')
      input.autoPickup=true
      input.yaw=Math.atan2(-p.x,p.z)+Math.sin(s.time*.4+team)*.7
      input.moveZ=1
      input.sprint=true
    }
    step(s,inputs,1/NETWORK_HZ)
    if(++tick%SNAPSHOT_TICKS===0||(s.phase as string)==='over')await sample()
  }
  const duration=s.time-start,a=reference.report(duration),b=local.report(duration)
  console.log(JSON.stringify({node:process.version,transport:'paired loopback WS, synthetic lockstep, UTF-8 payload only',
    seed,peersPerArm:count,bots:s.players.length-count,keyframeEvery,phase:s.phase,seconds:round(duration),tick,
    unfiltered:a,local:b,roomPayloadSavedPct:round(100*(1-b.roomBytes/a.roomBytes))}))
}finally{
  Math.random=saved
  for(const socket of clients)socket.terminate()
  for(const socket of server.clients)socket.terminate()
  server.close()
}
