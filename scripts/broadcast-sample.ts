// node --import tsx scripts/broadcast-sample.ts [human count ...]
// In-process A/B for serialization, not TCP throughput or end-to-end RTT.
// Exactly one simulation feeds both paths. Include UTF-8 sizing/flattening
// in the timed send; alternate the order each frame. No remote connections.
// oneBytes is seat zero, not an across-room average. Public deltas usually
// have identical sizes, but the recovery sample sends seat zero a keyframe.
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'
import {BR_CAPACITY,createGame,makeDelta,NETWORK_HZ,SNAPSHOT_TICKS,step,type State} from '@rift/game'
import {broadcast,type Subscriber} from '../apps/server/src/broadcast.js'

// Reference: server 55a8139. Keep the old filtering and clone independent.
function privateFields(state:State,team:number){
  const markers:State['markers']={},tactics:State['tactics']={}
  for(const p of state.players){
    if(p.team!==team)continue
    if(state.markers[p.id])markers[p.id]=state.markers[p.id]
    if(state.tactics[p.id])tactics[p.id]=state.tactics[p.id]
  }
  return {markers,tactics}
}
const original:typeof broadcast=(prev,state,peers)=>{
  const delta=prev&&makeDelta(prev,state)
  for(const peer of peers){
    if(!peer.member.connected)continue
    if(peer.socket.bufferedAmount>192*1024&&state.phase!=='over'){
      peer.forceFull=true
      continue
    }
    const {ack,ping}=peer
    const packet=!delta||peer.forceFull?
      {type:'state',ack,ping,state:{...state,...privateFields(state,peer.member.team)}}:
      {type:'delta',ack,ping,delta:delta.markers||delta.tactics?{...delta,...privateFields(state,peer.member.team)}:delta}
    if(peer.socket.readyState===WebSocket.OPEN)peer.socket.send(JSON.stringify(packet))
    peer.forceFull=false
  }
  return structuredClone(state)
}

function recorder(count:number){
  const frames:string[]=[],sizes:number[]=[]
  const peers=Array.from({length:count},(_,team)=>({
    member:{team,connected:true},forceFull:true,ack:0,ping:20+team,
    socket:{readyState:WebSocket.OPEN,bufferedAmount:0,send(frame:string){
      frames.push(frame)
      sizes.push(Buffer.byteLength(frame,'utf8'))
    }}
  } satisfies Subscriber))
  return {peers,frames,sizes,prev:null as State|null}
}

type Row={oldMs:number;newMs:number;packets:number;one:number;room:number}
function describe(rows:Row[]){
  const stats=(key:keyof Row)=>{
    const a=rows.map(r=>r[key]).sort((a,b)=>a-b)
    const round=(n:number)=>Math.round(n*1000)/1000
    return {mean:round(a.reduce((x,y)=>x+y,0)/a.length),p95:round(a[Math.ceil(a.length*.95)-1]),max:round(a.at(-1)!)}
  }
  return {frames:rows.length,packets:rows.reduce((n,r)=>n+r.packets,0),
    bytes:rows.reduce((n,r)=>n+r.room,0),oneBytes:stats('one'),roomBytes:stats('room'),
    beforeMs:stats('oldMs'),afterMs:stats('newMs')}
}

function sample(count:number){
  const seed=42,saved=Math.random
  let random=seed
  try{
    Math.random=()=>((random=Math.imul(1664525,random)+1013904223)>>>0)/4294967296
    const humans=Array.from({length:count},(_,team)=>({id:'h'+team,name:'Pilot'+team,team}))
    const s=createGame({mode:'br',teamSize:1,difficulty:'normal',seed,bots:true},humans)
    assert.equal(s.players.length,BR_CAPACITY)
    const a=recorder(count),b=recorder(count)
    const windows:Row[][]=[[],[],[]]
    let flip=false
    function record(tick:number){
      function run(emit:typeof broadcast,out:typeof a){
        out.frames.length=out.sizes.length=0
        for(const p of out.peers)p.ack=tick
        const start=performance.now()
        out.prev=emit(out.prev,s,out.peers)
        return performance.now()-start
      }
      flip=!flip
      const first=flip?run(original,a):run(broadcast,b)
      const last=flip?run(broadcast,b):run(original,a)
      assert.deepEqual(b.sizes,a.sizes)
      // Parse and compare divergent field orders outside the timed section.
      for(const [i,frame] of b.frames.entries())if(a.frames[i]!==frame)
        assert.deepEqual(JSON.parse(frame),JSON.parse(a.frames[i]))
      return {oldMs:flip?first:last,newMs:flip?last:first,packets:b.frames.length,
        one:b.sizes[0]??0,room:b.sizes.reduce((x,y)=>x+y,0)}
    }
    const keyframe=record(0)
    let tick=0
    while(s.phase==='countdown'){
      step(s,{},1/NETWORK_HZ)
      if(++tick%SNAPSHOT_TICKS===0)record(0)
    }
    // Isolate one delayed subscriber; do not pad the measured playing windows.
    for(const out of [a,b])out.peers[0].socket.bufferedAmount=193*1024
    const blocked=record(0)
    assert.equal(blocked.packets,count-1)
    for(const out of [a,b])out.peers[0].socket.bufferedAmount=0
    const recovery=record(0)
    assert.equal(JSON.parse(b.frames[0]).type,'state')
    const width=30*NETWORK_HZ
    for(tick=1;tick<=3*width&&s.phase!=='over';tick++){
      step(s,{},1/NETWORK_HZ)
      if(tick%SNAPSHOT_TICKS!==0&&(s.phase as string)!=='over')continue
      const row=record(tick)
      assert.equal(row.packets,count)
      windows[Math.floor((tick-1)/width)].push(row)
    }
    const combined=windows.flat()
    return {node:process.version,seed,humans:count,bots:s.players.length-count,ticks:tick-1,keyframe,recovery,overall:describe(combined),
      windows:windows.map((rows,i)=>rows.length?{from:i*30,...describe(rows)}:null)}
  }finally{Math.random=saved}
}

const counts=process.argv.slice(2).map(Number)
for(const n of counts.length?counts:[BR_CAPACITY,BR_CAPACITY/2,1]){
  if(!Number.isInteger(n)||n<1||n>BR_CAPACITY)throw new Error('Use 1 to '+BR_CAPACITY+' human seats')
  console.log(JSON.stringify(sample(n)))
}
