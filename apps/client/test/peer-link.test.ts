import assert from 'node:assert/strict'
import test,{type TestContext} from 'node:test'
import type {PeerSignal} from '@rift/game'
import {PeerLink} from '../src/peerLink.js'

// Keep CI offline. Fake only the RTC delivery boundary, including the cases
// where a browser announces a data channel that is already open.
class Channel {
  label = 'rift-v1'
  ordered = true
  maxPacketLifeTime = null
  maxRetransmits = null
  bufferedAmount = 0
  readyState = 'open'
  onmessage?: (event:{data:string})=>void
  onclose?: ()=>void
  peer?:Channel
  dropAck = false
  failAfter = Infinity
  send(data:string) {
    assert.ok(Buffer.byteLength(data)<=16*1024)
    if (data.startsWith('#') && this.dropAck) return
    if (this.failAfter--<=0) throw Error('channel failed')
    this.peer?.onmessage?.({data})
  }
  close() { this.onclose?.() }
}

function pair(t:TestContext, unsupported=false) {
  const direct = new Channel(), remote = new Channel()
  direct.peer = remote
  remote.peer = direct
  const events:string[][] = [[],[]]
  const messages:string[][] = [[],[]]
  const signals:PeerSignal[] = []
  const old = Object.getOwnPropertyDescriptor(globalThis,'RTCPeerConnection')
  class Connection {
    constructor() { if (unsupported) throw Error('unavailable') }
    createDataChannel() { return direct }
    async createOffer() { return {type:'offer',sdp:'test'} }
    close() {}
    set ondatachannel(cb:(e:{channel:Channel})=>void) { cb({channel:remote}) }
  }
  Object.defineProperty(globalThis,'RTCPeerConnection',{configurable:true,value:Connection})
  const make = (i:number,signal:(m:PeerSignal)=>void)=> new PeerLink({
    host:i===0, iceServers:[],
    signal:m=>{signals.push(m);signal(m)},
    onOpen:p=>events[i].push(p),
    onPath:p=>events[i].push('switch:'+p),
    onMessage:m=>messages[i].push(m),
    onClose:()=>events[i].push('closed')
  })
  const host = make(0,m=>guest.receive(m))
  const guest = make(1,m=>host.receive(m))
  t.after(()=>{
    host.close()
    guest.close()
    if (old) Object.defineProperty(globalThis,'RTCPeerConnection',old)
    else Reflect.deleteProperty(globalThis,'RTCPeerConnection')
  })
  guest.start()
  host.start()
  return {host,guest,direct,remote,signals,messages,events}
}

test('direct private streams fragment large snapshots without splitting Unicode or relaying data',t=>{
  const {host,guest,messages,events,signals} = pair(t)
  const snapshot = 'a'.repeat(4093)+'😃'+'物资👀'.repeat(18000)
  for (let i=0;i<6;i++) host.send(snapshot)
  guest.send('!join:ABC123')
  assert.deepEqual(events,[['direct'],['direct']])
  assert.deepEqual(messages, [['!join:ABC123'],Array(6).fill(snapshot)])
  assert.equal(signals.some(m=>m.kind==='relay'),false)
})

test('mid-frame failure drops the partial frame and replays only unconfirmed data once',t=>{
  const {host,guest,remote,direct,messages,events,signals} = pair(t)
  host.send('confirmed')
  remote.dropAck = true
  host.send('delivered')
  direct.failAfter = 1
  const snapshot = 'x'.repeat(200_000)
  host.send(snapshot)
  host.send('delta')
  guest.send('action')
  assert.deepEqual(events,[['direct','switch:relay'],['direct','switch:relay']])
  assert.deepEqual(messages,[['action'],['confirmed','delivered',snapshot,'delta']])
  assert.deepEqual(signals.filter(m=>m.kind==='relay').map(m=>m.data.slice(0,3)),['2:d','3:x','4:d','1:a'])
})

test('missing action ACK triggers a one-way switchover, not a second action',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {guest,direct,messages,events} = pair(t)
  direct.dropAck = true
  guest.send('once')
  t.mock.timers.tick(2001)
  guest.send('next')
  assert.deepEqual(messages,[['once','next'],[]])
  assert.deepEqual(events,[['direct','switch:relay'],['direct','switch:relay']])
})

test('RTC unavailable uses relay immediately; closed links ignore late signals',t=>{
  const {host,guest,messages,events} = pair(t,true)
  host.send('state')
  guest.send('!pong')
  guest.close()
  guest.close()
  guest.receive({kind:'relay',data:'2:late'})
  assert.deepEqual(messages,[['!pong'],['state']])
  assert.deepEqual(events,[['relay'],['relay','closed']])
})

test('over-limit or skipped input sequence never reaches Arena',t=>{
  const {host,guest,messages} = pair(t)
  host.receive({kind:'relay',data:'1:'+'x'.repeat(8192)})
  guest.receive({kind:'relay',data:'2:cannot apply without baseline'})
  assert.equal(host.readyState,3)
  assert.equal(guest.readyState,3)
  assert.deepEqual(messages,[[],[]])
})

test('opening handshake times out and a late channel cannot reopen the stream',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const old = Object.getOwnPropertyDescriptor(globalThis,'RTCPeerConnection')
  let late!:(e:{channel:Channel})=>void
  const events:string[]=[]
  class Stalled {
    set ondatachannel(cb:typeof late) {late=cb}
    close(){}
  }
  Object.defineProperty(globalThis,'RTCPeerConnection',{configurable:true,value:Stalled})
  const guest = new PeerLink({
    host:false,iceServers:[],signal:m=>events.push(m.kind),onOpen:p=>events.push('open:'+p),
    onMessage:()=>assert.fail(),onClose:()=>events.push('closed')
  })
  t.after(()=>{
    guest.close()
    if (old) Object.defineProperty(globalThis,'RTCPeerConnection',old)
    else Reflect.deleteProperty(globalThis,'RTCPeerConnection')
  })
  guest.start()
  t.mock.timers.tick(4999)
  assert.equal(guest.readyState,0)
  t.mock.timers.tick(1)
  late({channel:new Channel()})
  guest.send('!pong')
  assert.deepEqual(events,['fallback','open:relay','relay'])
})
