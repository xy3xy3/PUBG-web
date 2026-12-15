import test, {type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,makeDelta,type Config,type PeerClientPacket} from '@rift/game'
import {Network} from '../src/network.js'

const config:Config={mode:'br',bots:true,teamSize:2,difficulty:'normal',seed:1}
const invite='aB-cDeF_HijkLmN8'
const guestId='guest-0123456789'
const wait=()=>new Promise<void>(resolve=>setImmediate(resolve))

// In-memory /peer switch, deliberately without RTCPeerConnection. This runs
// the real room, input protocol and fallback transport without external ICE.
function fixture(t:TestContext){
  const sockets:Socket[]=[]
  const errors:string[]=[]
  let host:Socket|undefined,guest:Socket|undefined
  class Socket {
    static OPEN=1
    readyState=0
    bufferedAmount=0
    sent:string[]=[]
    onopen?:()=>void
    onclose?:()=>void
    onmessage?:(event:{data:string})=>void
    constructor(public url:URL){ sockets.push(this) }
    open(){this.readyState=1;this.onopen?.()}
    close(){this.readyState=3;this.onclose?.()}
    emit(packet:unknown){this.onmessage?.({data:JSON.stringify(packet)})}
    send(data:string){
      this.sent.push(data)
      if(this.url.pathname!=='/peer')return
      const packet:PeerClientPacket=JSON.parse(data)
      queueMicrotask(()=>{
        if(packet.kind==='host'){
          host=this
          this.emit({kind:'ready',id:'host',code:invite})
        }else if(packet.kind==='join'){
          guest=this
          this.emit({kind:'ready',id:guestId,code:invite})
          host?.emit({kind:'joined',id:guestId})
        }else if(packet.kind==='kick')guest?.emit({kind:'error',message:'Removed'})
        else (this===host?guest:host)?.emit({...packet,from:this===host?'host':guestId})
      })
    }
  }
  const storage=new Map([['riftfall.reconnect','dedicated-secret']])
  const globals:Record<string,unknown>={
    WebSocket:Socket,location:new URL('https://example.test/'),RTCPeerConnection:undefined,
    sessionStorage:{getItem:(key:string)=>storage.get(key),setItem:(key:string,v:string)=>storage.set(key,v),
      removeItem:(key:string)=>storage.delete(key)}
  }
  for(const [key,value] of Object.entries(globals)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{ if(previous)Object.defineProperty(globalThis,key,previous);else Reflect.deleteProperty(globalThis,key) })
  }
  const networks:Network[]=[]
  function network(){
    const n=new Network()
    n.onError=message=>errors.push(message)
    networks.push(n)
    return n
  }
  t.after(()=>{for(const n of networks)if(n.hosted)n.leave()})
  async function open(){
    // The first dynamic import may not have resolved at the next microtask.
    await import('../src/hostedRooms.js')
    await wait()
    const socket=sockets.at(-1)!
    assert.equal(socket.url.href,'wss://example.test/peer')
    socket.open()
    await wait()
    return socket
  }
  return {network,sockets,errors,storage,open}
}

test('cancel during module load never resurrects a peer room or steals the reconnect token',async t=>{
  const {network,sockets,storage}=fixture(t)
  const net=network()
  net.connect()
  net.host('Pilot',config)
  assert.equal(net.hosted?.mode,'connecting')
  net.leave()
  await import('../src/hostedRooms.js')
  await wait()
  assert.deepEqual(sockets.map(s=>s.url.pathname),['/ws','/ws'])
  sockets[0].onopen?.()
  sockets[0].emit({type:'hello',id:'stale',token:'invalid',resumed:false})
  assert.equal(sockets[0].sent.length,0)
  assert.equal(net.hosted,null)
  assert.equal(storage.get('riftfall.reconnect'),'dedicated-secret')
  sockets[1].open()
  assert.equal(JSON.parse(sockets[1].sent[0]).token,'dedicated-secret')
})

test('host, private invite, shared roster, removal and return to dedicated are isolated',async t=>{
  const {network,sockets,errors,storage,open}=fixture(t)
  const host=network(),guest=network()
  host.host('小胡',config)
  const rawHost=await open()
  assert.equal(host.hosted?.code,invite)
  assert.equal(host.hosted?.mode,'hosting')
  assert.equal(host.room?.private,true)
  assert.equal(host.room?.host,host.id)
  guest.joinHosted('A-1',invite)
  const rawGuest=await open()
  assert.equal(guest.hosted?.mode,'relay')
  assert.equal(host.hosted?.mode,'relay')
  assert.equal(guest.room?.members.length,2)
  assert.deepEqual(guest.room,host.room)
  assert.equal(guest.room?.members[0].name,'小胡')
  guest.ready(true)
  await wait()
  assert.equal(host.room?.members[1].ready,true)
  assert.equal(errors.length,0)
  host.member('remove',guest.id)
  await wait()
  assert.equal(guest.hosted,null)
  assert.equal(guest.room,null)
  assert.equal(host.room?.members.length,1)
  assert.equal(host.hosted?.mode,'hosting')
  assert.equal(rawGuest.readyState,3)
  assert.equal(errors.length,1)
  rawHost.close()
  assert.equal(host.hosted,null)
  assert.equal(host.room,null)
  assert.ok(sockets.slice(-2).every(s=>s.url.pathname==='/ws'))
  assert.equal(storage.get('riftfall.reconnect'),'dedicated-secret')
  assert.ok(![...rawHost.sent,...rawGuest.sent].join('').includes('dedicated-secret'))
})

test('bad invite stays local; a lost host clears the match and ignores stale callbacks',async t=>{
  const {network,sockets,errors,open}=fixture(t)
  const guest=network()
  guest.joinHosted('A','ABC123')
  assert.equal(sockets.length,0)
  guest.joinHosted('A',invite)
  const raw=await open()
  raw.emit({kind:'error',message:'Host has left'})
  raw.emit({kind:'ready',id:guestId,code:invite})
  assert.equal(guest.hosted,null)
  assert.equal(guest.connected,false)
  assert.equal(sockets.length,2)
  assert.deepEqual(errors,['Invalid peer invite','Host has left'])
})

test('a peer room cannot be kept alive forever by a silent signaling endpoint',async t=>{
  const {network,open,errors}=fixture(t)
  const guest=network()
  let now=20
  t.mock.method(performance,'now',()=>now)
  t.mock.timers.enable({apis:['setInterval']})
  guest.joinHosted('A',invite)
  const raw=await open()
  now+=16_000
  t.mock.timers.tick(1000)
  assert.equal(guest.hosted,null)
  assert.equal(raw.readyState,3)
  assert.deepEqual(errors,['Peer room timed out'])
})

test('guest refuses host-supplied markup before it can enter the lobby',async t=>{
  const {network,open,errors}=fixture(t)
  const guest=network()
  guest.joinHosted('A',invite)
  const raw=await open()
  raw.emit({kind:'relay',from:'host',data:'1:!join:ABCDEF'})
  raw.emit({kind:'relay',from:'host',data:'2:{"type":"error","message":"<b>not trusted</b>"}'})
  assert.equal(guest.hosted,null)
  assert.deepEqual(errors,['Invalid host data'])
})

test('only the first valid match snapshot grants bounded room startup time',async t=>{
  const {network,open,errors}=fixture(t)
  const guest=network()
  const self='1234567890abcdef',owner='abcdef1234567890'
  let now=100
  t.mock.method(performance,'now',()=>now)
  t.mock.timers.enable({apis:['setInterval']})
  const rawPromise=(()=>{
    guest.joinHosted('Guest',invite)
    return open()
  })()
  const raw=await rawPromise
  let sequence=0
  const send=(body:unknown)=>raw.emit({kind:'relay',from:'host',data:++sequence+':'+(typeof body==='string'?body:JSON.stringify(body))})
  send('!join:ABCDEF')
  send({type:'hello',id:self,token:'not-a-dedicated-token',resumed:false})
  const mode:Config={...config,mode:'tdm',teamSize:5,bots:false}
  const members=[{id:owner,name:'Host',team:0,ready:true,connected:true},{id:self,name:'Guest',team:1,ready:true,connected:true}]
  send({type:'room',room:{code:'ABCDEF',private:true,managed:true,host:owner,config:mode,members,capacity:10,countdown:0}})
  const state=createGame(mode,members)
  send({type:'state',state,ack:0,ping:0})
  assert.ok(guest.state)
  now+=35_000
  t.mock.timers.tick(1000)
  assert.ok(guest.hosted)
  send({type:'state',state,ack:1,ping:0})
  now+=56_000
  t.mock.timers.tick(1000)
  assert.equal(guest.hosted,null)
  assert.deepEqual(errors,['Peer room timed out'])
})

test('hosted island selection reaches the private guest and fills the same squad first',async t=>{
  const {network,open,errors}=fixture(t)
  const host=network(),guest=network()
  host.host('Pilot',{...config,brMap:'sanhok',teamSize:4})
  await open()
  guest.joinHosted('Wing',invite)
  await open()
  assert.equal(guest.room?.config.brMap,'sanhok')
  assert.equal(guest.room?.config.teamSize,4)
  assert.deepEqual(guest.room?.members.map(m=>m.team),[0,0])
  guest.leave()
  host.leave()
  await wait()
  assert.deepEqual(errors,[])
})

test('host cannot change the announced island or party size in a keyframe',async t=>{
  const {network,open,errors}=fixture(t)
  for(const changed of [{brMap:'br'},{teamSize:4},{brMap:'training'},{teamSize:5}]){
    const guest=network()
    guest.joinHosted('A',invite)
    const raw=await open()
    let sequence=0
    const send=(body:unknown)=>raw.emit({kind:'relay',from:'host',data:++sequence+':'+(typeof body==='string'?body:JSON.stringify(body))})
    const id='1234567890abcdef',owner='abcdef1234567890'
    send('!join:ABCDEF')
    send({type:'hello',id,token:'peer',resumed:false})
    const announced={...config,brMap:'sanhok'}
    const members=[{id:owner,name:'Host',team:0},{id,name:'Guest',team:1}]
    send({type:'room',room:{code:'ABCDEF',private:true,managed:true,host:owner,config:announced,members,capacity:100,countdown:0}})
    assert.equal(guest.room?.config.brMap,'sanhok')
    send({type:'state',ack:0,ping:0,state:{players:members,config:{...announced,...changed}}})
    assert.equal(guest.hosted,null)
    assert.equal(errors.at(-1),'Invalid host data')
  }
})

test('a four-person browser link accepts full BR snapshots and deltas, but not a 101st actor',async t=>{
  const {network,open,errors}=fixture(t)
  const guest=network()
  guest.joinHosted('Guest',invite)
  const raw=await open()
  let sequence=0
  const send=(body:unknown)=>raw.emit({kind:'relay',from:'host',data:++sequence+':'+(typeof body==='string'?body:JSON.stringify(body))})
  const id='1234567890abcdef',owner='abcdef1234567890'
  send('!join:ABCDEF')
  send({type:'hello',id,token:'peer',resumed:false})
  const members=[{id:owner,name:'Host',team:0},{id,name:'Guest',team:49}]
  send({type:'room',room:{code:'ABCDEF',private:true,managed:true,host:owner,config,members,capacity:100,countdown:0}})
  const state=createGame(config,members)
  send({type:'state',state,ack:0,ping:0})
  assert.equal(guest.state?.players.length,100)
  const next=structuredClone(state)
  next.players[99].yaw+=.75
  next.time+=.1
  send({type:'delta',delta:makeDelta(state,next),ack:1,ping:0})
  assert.equal(guest.state?.players[99].yaw,next.players[99].yaw)
  assert.deepEqual(errors,[])
  state.players.push({...state.players[99],id:'overflow'})
  send({type:'state',state,ack:2,ping:0})
  assert.equal(guest.hosted,null)
  assert.deepEqual(errors,['Invalid host data'])
})
