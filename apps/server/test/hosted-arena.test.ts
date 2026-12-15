import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { neutral, type ClientPacket, type Config, type ServerPacket } from '@rift/game'
import { Arena, type ArenaSocket } from '../src/arena.js'

const config: Config = {mode:'tdm', bots:false, teamSize:5, difficulty:'normal', seed:1}

// The browser bridge delivers strings rather than Node Buffers. Room and
// simulation time remain under control of the caller (no implicit timer).
class Channel extends EventEmitter implements ArenaSocket {
  readyState = 1
  bufferedAmount = 0
  code?: number
  frames: ServerPacket[] = []

  send(frame:string) { this.frames.push(JSON.parse(frame)) }
  ping() { this.emit('pong') }
  terminate() { this.close(1006) }
  close(code=1000) {
    if (this.readyState !== 1) return
    this.code = code
    this.readyState = 3
    this.emit('close')
  }
  receive(packet:ClientPacket) { this.emit('message',JSON.stringify(packet),false) }

  latest<T extends ServerPacket['type']>(type:T) {
    const packet = this.frames.findLast(frame=>frame.type===type)
    assert.ok(packet, type)
    return packet as Extract<ServerPacket,{type:T}>
  }
}

function connect(arena:Arena,role:'host'|'guest',token='') {
  const socket = new Channel()
  arena.accept(socket,role)
  socket.receive({type:'hello',token})
  return socket
}

test('a placement burst cannot trap a sandbox host or prevent room succession',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const arena=new Arena(0)
  const host=connect(arena,'host'),guest=connect(arena,'guest')
  host.receive({type:'create',config:{...config,mode:'br',teamSize:1},name:'A',private:true,sandbox:true})
  guest.receive({type:'join',name:'B',code:host.latest('room').room!.code})
  for(const peer of [host,guest])peer.receive({type:'ready',value:true})
  arena.pump(now+=50)
  for(let i=0;i<9;i++)host.receive({type:'sandbox',op:'spawn',request:{kind:'weapon',id:'med'}})
  assert.equal(host.latest('error').message,'Too many sandbox actions')
  arena.pump(now+=220)
  host.receive({type:'sandbox',op:'clear'})
  // 13th control within one second: only departure bypasses the control cap.
  host.receive({type:'leave'})
  assert.equal(host.latest('room').room,null)
  assert.equal(guest.latest('room').room!.host,guest.latest('hello').id)
  arena.pump(now+=100)
  const s=guest.latest('state').state
  assert.equal(s.players.length,1)
  assert.equal(s.sandbox?.counts.weapon,0)
  assert.equal(s.phase,'playing')
})

test('browser authority has a single private host, four humans and the full team layout',()=>{
  const arena = new Arena(0,{hosted:true})
  const host = connect(arena,'host')
  const a = connect(arena,'guest')
  const b = connect(arena,'guest')
  const c = connect(arena,'guest')
  assert.equal(connect(arena,'guest').code,1008)
  assert.equal(connect(arena,'host').code,1006)
  const hello = host.latest('hello')
  assert.match(hello.id,/^[a-f0-9]{16}$/)
  assert.match(hello.token,/^[A-Za-z0-9_-]{32}$/)
  a.receive({type:'create',name:'guest',config,private:true})
  assert.equal(a.frames.at(-1)?.type,'error')
  host.receive({type:'quick',name:'host',config})
  assert.equal(host.frames.at(-1)?.type,'error')
  host.receive({type:'create',name:'host',config,private:false})
  const room = host.latest('room').room!
  assert.match(room.code,/^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(room.host,hello.id)
  assert.equal(room.private,true)
  assert.equal(room.capacity,10)
  assert.ok(room.config.seed>0 && room.config.seed<2**30)
  for (const g of [a,b,c]) g.receive({type:'join',name:'player',code:room.code})
  assert.deepEqual(host.latest('room').room!.members.map(m=>m.team),[0,1,0,1])
  host.receive({type:'visibility',private:false})
  assert.equal(host.frames.at(-1)?.type,'error')
  host.receive({type:'promote',id:a.latest('hello').id})
  assert.equal(host.frames.at(-1)?.type,'error')

  // A transient guest cannot retain a seat or take it back with an old token.
  const old = c.latest('hello')
  c.close()
  assert.equal(host.latest('room').room!.members.length,3)
  const next = connect(arena,'guest',old.token)
  assert.notEqual(next.latest('hello').id,old.id)
  assert.equal(next.latest('hello').resumed,false)
  // Removal must release the link without a cooperative guest response.
  host.receive({type:'remove',id:b.latest('hello').id})
  assert.equal(b.code,1000)
  b.receive({type:'join',name:'returning',code:room.code})
  assert.equal(host.latest('room').room!.members.length,2)
  assert.equal(connect(arena,'guest').latest('hello').resumed,false)
  host.close()
  assert.equal(a.latest('room').room,null)
  assert.equal(b.latest('room').room,null)
})

test('hosted match uses validated inputs, ordered snapshots and the regular disconnect outcome',()=>{
  const arena = new Arena(0,{hosted:true})
  const host = connect(arena,'host')
  const guest = connect(arena,'guest')
  host.receive({type:'create',name:'host',config:{...config,mode:'br',teamSize:4},private:true})
  const room = host.latest('room').room!
  assert.equal(room.capacity,100)
  guest.receive({type:'join',name:'guest',code:room.code})
  assert.equal(guest.latest('room').room!.members[1].team,1)
  for (const channel of [host,guest]) channel.receive({type:'ready',value:true})
  const now = performance.now()
  arena.pump(now+100)
  assert.deepEqual(guest.latest('state').state,host.latest('state').state)
  guest.receive({type:'input',seq:2,input:{...neutral(),moveX:5}})
  guest.receive({type:'input',seq:1,input:neutral()})
  arena.pump(now+200)
  assert.equal(guest.latest('delta').ack,2)
  assert.equal(host.latest('delta').ack,0)
  guest.close()
  assert.equal(host.latest('room').room!.members.length,1)
  assert.equal(host.latest('delta').delta.phase,'over')
  host.close()
})

test('hosted bridge rejects binary, malformed and oversized frames before accepting a peer',()=>{
  const arena = new Arena(0,{hosted:true})
  for (const [frame,binary,expected] of [
    ['{}',true,1003],['{',false,1007],['{}',false,1007],
    [JSON.stringify({type:'hello',token:'名'.repeat(1400)}),false,1009],
    [JSON.stringify({type:'hello',token:'a'.repeat(4096)}),false,1009],
    [JSON.stringify({type:'list'}),false,1008]
  ] as const) {
    const channel = new Channel()
    arena.accept(channel,'guest')
    channel.emit('message',frame,binary)
    assert.equal(channel.code,expected)
    assert.deepEqual(channel.frames,[])
  }
})

test('browser map startup tolerates a cold render stall but does not extend dead sessions indefinitely',t=>{
  let now=100
  t.mock.method(performance,'now',()=>now)
  const arena=new Arena(0,{hosted:true})
  const host=connect(arena,'host'),guest=connect(arena,'guest')
  host.receive({type:'create',name:'host',config,private:true})
  guest.receive({type:'join',name:'guest',code:host.latest('room').room!.code})
  for(const p of [host,guest])p.receive({type:'ready',value:true})
  now+=100
  arena.pump(now)
  assert.equal(guest.latest('state').state.phase,'countdown')

  guest.ping=()=>{} // guest page cannot process application messages while loading
  now+=35_000
  arena.pump(now)
  assert.equal(host.readyState,1)
  assert.equal(guest.readyState,1)

  now+=50_000
  arena.pump(now) // healthy host can answer its own ping
  now+=6_000
  arena.pump(now)
  assert.equal(guest.code,1006)
  assert.equal(host.latest('room').room!.members.length,1)
  host.close()
})

test('config and input fields cannot grant sandbox privileges in an ordinary or hosted room',()=>{
  for(const hosted of [false,true]) {
    const arena=new Arena(0,{hosted})
    const host=connect(arena,'host'),guest=connect(arena,'guest')
    const roomConfig={...config,mode:'br',brMap:'br',teamSize:1,sandbox:true,flight:true} as const
    host.emit('message',JSON.stringify({type:'create',name:'host',config:{...roomConfig,mode:'sandbox'},private:true}),false)
    assert.equal(host.frames.at(-1)?.type,'error')
    if(hosted){
      host.receive({type:'create',name:'host',config:roomConfig,private:true,sandbox:true})
      assert.equal(host.frames.at(-1)?.type,'error')
    }
    host.receive({type:'create',name:'host',config:roomConfig,private:true})
    const room=host.latest('room').room!
    assert.equal('sandbox' in room.config||'flight' in room.config,false)
    guest.receive({type:'join',name:'guest',code:room.code})
    for(const channel of [host,guest])channel.receive({type:'ready',value:true})
    const now=performance.now()
    arena.pump(now+100)
    const initial=host.latest('state').state
    assert.equal(initial.phase,'countdown')
    assert.ok(initial.players.every(p=>p.motion==='plane'))
    // Advance past the countdown so this exercises live commands, not the ready gate.
    for(let i=2;i<=33;i++)arena.pump(now+i*100)
    assert.ok(host.frames.some(m=>m.type==='delta'&&m.delta.phase==='playing'))
    const input={...neutral(),sandbox:true,lift:1,actions:['fly'],commands:[
      {op:'spawn',kind:'npc',id:'normal'},{op:'sandbox',id:'sedan'},{op:'practice',id:'supplies'}
    ]}
    for(const channel of [host,guest])channel.emit('message',JSON.stringify({type:'input',seq:1,input}),false)
    arena.pump(now+3500)
    for(const channel of [host,guest]){
      assert.equal(channel.latest('delta').ack,1)
      for(const m of channel.frames)if(m.type==='delta'){
        assert.equal(m.delta.players.length,2)
        assert.ok(m.delta.players.every(p=>!p.motion||p.motion==='plane'))
        assert.equal(m.delta.cars?.length??initial.cars.length,initial.cars.length)
        assert.equal(m.delta.add?.length??0,0)
      }
    }
    guest.close()
    host.close()
  }
})

test('dedicated full-lobby bursts publish the latest roster before the first game frame',t=>{
  let now=1000
  t.mock.method(performance,'now',()=>now)
  const arena=new Arena(0)
  const players=Array.from({length:100},()=>connect(arena,'guest'))
  const host=players[0]
  host.receive({type:'create',name:'Pilot',config:{...config,mode:'br',teamSize:2,bots:true},private:true})
  const code=host.latest('room').room!.code
  for(const [i,p] of players.entries())if(i)p.receive({type:'join',code,name:'P'+i})
  const extra=connect(arena,'guest')
  extra.receive({type:'join',name:'Overflow',code})
  assert.match(extra.latest('error').message,/full/)
  arena.pump(now+=50)
  assert.equal(host.latest('room').room?.members.length,100)
  assert.equal(players.at(-1)!.latest('room').room?.members.at(-1)?.team,49)
  const previous=host.frames.length
  for(const p of players)p.receive({type:'ready',value:true})
  arena.pump(now+=50)
  assert.deepEqual(host.frames.slice(previous).map(p=>p.type),['room','state'])
  assert.ok(host.latest('room').room?.members.every(m=>m.ready))
  const roster=host.latest('state').state.players
  assert.equal(roster.length,100)
  assert.ok(roster.every(p=>!p.bot))
})
