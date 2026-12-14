import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { WebSocket } from 'ws'
import type { PeerServerPacket } from '@rift/game'
import { createArena } from '../src/http.js'

async function start(t:TestContext) {
  const app = createArena()
  t.after(() => app.close())
  app.server.listen(0,'127.0.0.1')
  await once(app.server,'listening')
  const address = app.server.address()
  assert(address && typeof address !== 'string')
  const host = '127.0.0.1:' + address.port
  const url = 'ws://' + host + '/peer'

  async function connect() {
    const ws = new WebSocket(url,{origin:'http://' + host})
    const messages = on(ws,'message',{close:['close']})
    const closed = once(ws,'close')
    await once(ws,'open')
    const read = async () => {
      const msg = await messages.next()
      assert(!msg.done,'unexpected disconnect')
      return JSON.parse(msg.value[0].toString()) as PeerServerPacket
    }
    return { ws, closed, read, send:(packet:unknown) => ws.send(JSON.stringify(packet)) }
  }

  async function enter(code?:string) {
    const peer = await connect()
    peer.send(code ? {kind:'join',code} : {kind:'host'})
    const ready = await peer.read()
    assert(ready.kind === 'ready')
    return {...peer,id:ready.id,code:ready.code}
  }
  return {url,connect,enter}
}

test('peer signaling and relay are addressed, origin-checked and isolated from dedicated rooms', {timeout:10000}, async t => {
  const {url,connect,enter} = await start(t)
  await assert.rejects(once(new WebSocket(url,{origin:'https://other.invalid'}),'open'),/403/)
  const stranger = await connect()
  stranger.send({type:'quick'})
  assert.equal((await stranger.read()).kind,'error')
  const owner = await enter(), other = await enter()
  assert.equal(owner.id,'host')
  assert.match(owner.code,/^[\w-]{16}$/)
  assert.notEqual(owner.code,other.code)
  const guest = await enter(owner.code), sibling = await enter(owner.code)
  assert.deepEqual(await owner.read(),{kind:'joined',id:guest.id})
  assert.deepEqual(await owner.read(),{kind:'joined',id:sibling.id})
  const foreign = await enter(other.code)
  assert.deepEqual(await other.read(),{kind:'joined',id:foreign.id})
  other.send({kind:'offer',to:guest.id,sdp:'wrong room'})
  owner.send({kind:'offer',to:guest.id,sdp:'test'})
  assert.deepEqual(await guest.read(),{kind:'offer',from:'host',sdp:'test'})
  guest.send({kind:'answer',to:'host',from:sibling.id,sdp:'response'})
  assert.deepEqual(await owner.read(),{kind:'answer',from:guest.id,sdp:'response'})
  const candidate = {candidate:'test',sdpMid:'0',sdpMLineIndex:0,usernameFragment:'test'}
  guest.send({kind:'ice',to:'host',candidate:{...candidate,other:'ignored'}})
  assert.deepEqual(await owner.read(),{kind:'ice',from:guest.id,candidate})
  owner.send({kind:'fallback',to:guest.id})
  assert.deepEqual(await guest.read(),{kind:'fallback',from:'host'})
  const data = JSON.stringify({snapshot:'a'.repeat(180 * 1024)})
  owner.send({kind:'relay',to:guest.id,data})
  assert.deepEqual(await guest.read(),{kind:'relay',from:'host',data})
  guest.send({kind:'relay',to:'host',data:'input'})
  assert.deepEqual(await owner.read(),{kind:'relay',from:guest.id,data:'input'})
  guest.send({kind:'relay',to:sibling.id,data:'forbidden'})
  assert.equal((await guest.read()).kind,'error')
  assert.deepEqual(await owner.read(),{kind:'left',id:guest.id})
  owner.send({kind:'relay',to:sibling.id,data:'only this'})
  assert.deepEqual(await sibling.read(),{kind:'relay',from:'host',data:'only this'})
})

test('peer rooms cap guests, reclaim kicked seats and expire when the owner leaves', {timeout:10000}, async t => {
  const {connect,enter} = await start(t)
  const owner = await enter()
  const guests = await Promise.all([enter(owner.code),enter(owner.code),enter(owner.code)])
  for (const _ of guests) assert.equal((await owner.read()).kind,'joined')
  const extra = await connect()
  extra.send({kind:'join',code:owner.code})
  assert.equal((await extra.read()).kind,'error')
  owner.send({kind:'kick',to:guests[1].id})
  assert.equal((await guests[1].read()).kind,'error')
  assert.deepEqual(await owner.read(),{kind:'left',id:guests[1].id})
  const replacement = await enter(owner.code)
  assert.deepEqual(await owner.read(),{kind:'joined',id:replacement.id})
  owner.ws.close()
  for (const p of [guests[0],guests[2],replacement]) {
    assert.equal((await p.read()).kind,'error')
    await p.closed
  }
  const late = await connect()
  late.send({kind:'join',code:owner.code})
  assert.equal((await late.read()).kind,'error')
})

test('invalid direction, oversized relay and malformed packets disconnect only the sender', {timeout:10000}, async t => {
  const {enter} = await start(t)
  const owner = await enter()
  for (const invalid of [
    {kind:'offer',sdp:'unexpected'},
    {kind:'ice',candidate:{candidate:[]}},
    {kind:'relay',data:'x'.repeat(8193)},
    {kind:'relay',data:{}},
    {kind:'kick'},
    {kind:'host'}
  ]) {
    const guest = await enter(owner.code)
    assert.equal((await owner.read()).kind,'joined')
    guest.send({...invalid,to:'host'})
    assert.equal((await guest.read()).kind,'error')
    assert.deepEqual(await owner.read(),{kind:'left',id:guest.id})
  }
  const flood = await enter(owner.code)
  assert.equal((await owner.read()).kind,'joined')
  for (let i=0;i<256;i++) flood.send({kind:'relay',to:'host',data:'x'})
  assert.equal((await flood.read()).kind,'error')
  assert.equal((await flood.closed)[0],1008)
})
