import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { WebSocket } from 'ws'
import {
  applyDelta, createGame, defaultKit, ground, makeDelta, neutral, predict, step,
  type Config, type ClientPacket, type ServerPacket, type Input,
} from '@rift/game'
import { createArena } from '../src/http.js'
import { parseInput } from '../src/validation.js'

const config: Config = { mode:'tdm', bots:false, teamSize:5, difficulty:'normal', seed:19 }
type Packet<T> = Extract<ServerPacket,{ type:T }>

async function start(t: TestContext, countdown = 0) {
  const app = createArena(countdown)
  t.after(() => app.close())
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  const address = app.server.address()
  assert(address && typeof address !== 'string')
  const url = 'ws://127.0.0.1:' + address.port + '/ws'
  return async function client(token = '') {
    const socket = new WebSocket(url)
    const messages = on(socket, 'message', { close:['close'] })
    async function read<T extends ServerPacket['type']>(type: T, where?: (pkt: Packet<T>)=>boolean) {
      while (true) {
        const event = await messages.next()
        assert(!event.done, 'closed before ' + type)
        const msg = JSON.parse(event.value[0].toString()) as ServerPacket
        if (msg.type === 'error' && type !== 'error') throw new Error(msg.message)
        if (msg.type === type && (!where || where(msg as Packet<T>))) return msg as Packet<T>
      }
    }
    const send = (packet: ClientPacket) => socket.send(JSON.stringify(packet))
    await once(socket,'open')
    send({ type:'hello', token })
    const hello = await read('hello')
    return { socket, send, read, hello }
  }
}

test('lobby receives WebSocket RTT before joining a match', {timeout:5000}, async t=>{
  const connect=await start(t)
  const client=await connect()
  const {ping}=await client.read('latency')
  assert.ok(Number.isInteger(ping) && ping>0)
})

test('FFA matchmaking uses unique seats and synchronizes random spawns across clients', {timeout:10000}, async t=>{
  const connect=await start(t)
  const a=await connect(),b=await connect()
  const cfg:Config={...config,arena:'foundry',mode:'ffa'}
  a.send({type:'quick',config:cfg,name:'One'})
  const room=(await a.read('room')).room!
  assert.equal(room.capacity,10)
  assert.equal(room.config.teamSize,1)
  b.send({type:'quick',config:cfg,name:'Two'})
  assert.equal((await b.read('room')).room!.code,room.code)
  const s=(await a.read('state')).state
  assert.deepEqual(s,(await b.read('state')).state)
  assert.equal(s.players.length,2)
  assert.notEqual(s.players[0].team,s.players[1].team)
  assert.notEqual(s.players[0].x,s.players[1].x)
  b.send({type:'leave'})
  const last=await a.read('delta',d=>d.delta.phase==='over')
  assert.equal(last.delta.winner,s.players[0].team)
})

test('private room, human-only ready gate, authoritative frames, reconnect and leave', { timeout:10000 }, async t => {
  const connect = await start(t)
  const a=await connect(), b=await connect()
  a.send({ type:'create', config, name:'<Bryn>', private:true })
  const room=(await a.read('room')).room!
  assert.equal(room.members[0].name,'Bryn')
  b.send({ type:'list' })
  assert.deepEqual((await b.read('rooms')).rooms, [])
  a.send({ type:'ready', value:true })
  assert.equal((await a.read('room')).room!.countdown,null)
  b.send({ type:'join', code:room.code.toLowerCase(), name:'Clef' })
  const joined=(await b.read('room')).room!
  assert.deepEqual(joined.members.map(m=>m.team), [0,1])
  b.send({ type:'team', team:0 })
  b.send({ type:'ready', value:true })
  assert.equal((await b.read('room', pkt=>pkt.room!.members.every(m=>m.ready))).room!.countdown,null)
  b.send({ type:'team', team:1 })
  b.send({ type:'ready', value:true })
  const full=await a.read('state')
  assert.equal(full.state.players.length,2)
  assert.deepEqual(full.state, (await b.read('state')).state)
  a.send({type:'remove',id:b.hello.id})
  assert.match((await a.read('error')).message,/started/)

  let state = full.state
  while (state.phase !== 'playing') state = applyDelta(state,(await a.read('delta')).delta)
  a.send({ type:'input', seq:1, input:{ ...neutral(), yaw:1.2, crouch:true } })
  a.send({ type:'input', seq:1, input:{ ...neutral(), yaw:-1 } })
  const delta = await a.read('delta', packet=>packet.ack === 1)
  state = applyDelta(state,delta.delta)
  const pilot = state.players.find(p=>p.id === a.hello.id)!
  assert.equal(pilot.yaw,1.2)
  assert.equal(pilot.stance,'crouch')
  const other = await b.read('delta', packet=>packet.delta.time === state.time)
  assert.deepEqual(delta.delta,other.delta)
  assert.equal(other.ack,0)

  a.socket.close()
  await b.read('room', pkt=>pkt.room!.members[0].connected === false)
  const recovered = await connect(a.hello.token)
  assert.equal(recovered.hello.id,a.hello.id)
  assert.equal(recovered.hello.resumed,true)
  const snapshot=await recovered.read('state')
  assert.equal(snapshot.state.players.length,2)
  assert(snapshot.state.time>=state.time)
  assert.equal(snapshot.ack,0)
  recovered.send({type:'leave'})
  assert.equal((await recovered.read('room')).room,null)
  await b.read('room', pkt=>pkt.room!.members.length === 1)
  const dropped=await b.read('delta',pkt=>pkt.delta.players[0].alive===false)
  assert.equal(dropped.delta.players[0].respawn,-1)
  assert.equal(dropped.delta.phase,'over')
  assert.equal(dropped.delta.winner,1)
})

test('the room applies a full kit during countdown and restores it after reconnect', {timeout:10000},async t=>{
  const connect=await start(t)
  const player=await connect(),observer=await connect()
  player.send({type:'create',config,name:'Gale',private:true})
  const code=(await player.read('room')).room!.code
  observer.send({type:'join',code,name:'Lee'})
  await observer.read('room')
  const kit={...defaultKit(),appearance:'female' as const,secondary:'zenith.scope.loops',helmet:3,armor:1,pack:3}
  kit.throwables.frag=0
  kit.throwables.smoke=4
  player.send({type:'ready',value:true,kit})
  observer.send({type:'ready',value:true})
  const full=await player.read('state')
  assert.equal(full.state.phase,'countdown')
  const initial=full.state.players.find(p=>p.id===player.hello.id)!
  assert.equal(initial.appearance,'female')
  assert.equal(initial.slots[2]?.id,'zenith')
  assert.deepEqual(initial.slots[2]?.mods,['scope','loops'])
  assert.deepEqual([initial.helmet.level,initial.armor.level,initial.pack],[3,1,3])
  assert.equal(initial.bag.frag,undefined)
  assert.equal(initial.bag.smoke,4)
  assert.equal(full.state.players.find(p=>p.id===observer.hello.id)?.slots[2]?.id,'surge')
  let remote=(await observer.read('state')).state
  const mods=['holo','compensatorSMG','grip','heavy','extendedSMG']
  const id=['vectora',...mods].join('.')
  player.send({type:'input',seq:1,input:{...neutral(),commands:[{op:'loadout',id}]}})
  while(remote.phase==='countdown')remote=applyDelta(remote,(await observer.read('delta')).delta)
  const pilot=remote.players.find(p=>p.id===player.hello.id)!
  assert.equal(pilot.appearance,'female')
  assert.equal(pilot.loadout,'vectora')
  assert.deepEqual(pilot.slots[1]?.mods,mods)
  assert.equal(pilot.slots[1]?.ammo,33)
  player.socket.close()
  await observer.read('room',pkt=>pkt.room!.members.some(m=>!m.connected))
  const resumed=await connect(player.hello.token)
  const actor=(await resumed.read('state')).state.players.find(p=>p.id===player.hello.id)!
  assert.equal(actor.appearance,'female')
  assert.deepEqual(actor.slots[1],pilot.slots[1])
  assert.deepEqual(actor.slots[2],initial.slots[2])
  assert.equal(actor.bag.smoke,4)
  assert.equal(actor.bag.frag,undefined)
  assert.deepEqual(actor.loadoutMods,mods)
})

test('canopy steering reaches the observer and survives reconnect', {timeout:10000}, async t=>{
  const connect=await start(t)
  const a=await connect(),b=await connect()
  a.send({type:'create',name:'Pilot',private:true,config:{...config,mode:'br',teamSize:1}})
  const code=(await a.read('room')).room!.code
  b.send({type:'join',name:'Observer',code})
  await b.read('room')
  for(const user of [a,b])user.send({type:'ready',value:true})
  await a.read('state')
  await b.read('state')
  await a.read('delta',packet=>packet.delta.phase==='playing')
  a.send({type:'input',seq:1,input:{...neutral(),actions:['jump']}})
  await a.read('delta',packet=>packet.delta.players[0].motion==='fall')
  a.send({type:'input',seq:2,input:{...neutral(),actions:['interact']}})
  await a.read('delta',packet=>packet.delta.players[0].deploy===1)
  let seq=2
  const timer=setInterval(()=>a.send({type:'input',seq:++seq,input:{...neutral(),moveX:1,moveZ:1}}),33)
  t.after(()=>clearInterval(timer))
  const {delta}=await a.read('delta',packet=>(packet.delta.players[0].wing?.turn??0)>.7)
  clearInterval(timer)
  assert.ok(delta.players[0].wing!.swing>.6)
  const seen=await b.read('delta',packet=>packet.delta.time===delta.time)
  assert.deepEqual(seen.delta.players[0].wing,delta.players[0].wing)
  a.socket.close()
  await b.read('room',packet=>!packet.room!.members[0].connected)
  const restored=await connect(a.hello.token)
  const pilot=(await restored.read('state')).state.players[0]
  assert.equal(pilot.motion,'chute')
  assert.ok(pilot.wing!.turn>=delta.players[0].wing!.turn)
})

test('waypoints are visible only to squad members across input deltas and reconnects', {timeout:10000}, async t=>{
  const connect=await start(t)
  const a=await connect(),b=await connect(),c=await connect()
  a.send({type:'create',name:'Leader',private:true,config:{...config,mode:'br',teamSize:2}})
  const code=(await a.read('room')).room!.code
  b.send({type:'join',name:'Ally',code})
  await b.read('room')
  b.send({type:'team',team:0})
  await b.read('room',msg=>msg.room!.members[1].team===0)
  c.send({type:'join',name:'Opponent',code})
  const room=(await c.read('room')).room!
  assert.notEqual(room.members[2].team,0)
  for(const user of [a,b,c])user.send({type:'ready',value:true})
  const first=(await a.read('state')).state
  // No loose stacks are visible from the aircraft. Both the first frame
  // and the two reconnect keyframes must use the same projection.
  assert.ok(first.loot.every(l=>l.container))
  for(const user of [b,c])assert.deepEqual((await user.read('state')).state.flight,first.flight)
  const pin={x:-47,z:103}
  const markers={[a.hello.id]:pin}
  a.send({type:'input',seq:1,input:{...neutral(),waypoint:pin}})
  const sent=await a.read('delta',msg=>msg.ack===1)
  assert.deepEqual(sent.delta.markers,markers)
  assert.deepEqual((await b.read('delta',msg=>msg.delta.time===sent.delta.time)).delta.markers,markers)
  assert.deepEqual((await c.read('delta',msg=>msg.delta.time===sent.delta.time)).delta.markers,{})
  b.socket.close()
  c.socket.close()
  await a.read('room',msg=>msg.room!.members.filter(x=>x.connected).length===1)
  const ally=await connect(b.hello.token), rival=await connect(c.hello.token)
  for(let i=0;i<2;i++){
    const allyState=(await ally.read('state')).state
    const rivalState=(await rival.read('state')).state
    assert.deepEqual(allyState.markers,markers)
    assert.deepEqual(rivalState.markers,{})
    assert.deepEqual(allyState.loot,first.loot)
    assert.deepEqual(rivalState.loot,first.loot)
  }
  a.send({type:'input',seq:2,input:{...neutral(),waypoint:null}})
  assert.deepEqual((await ally.read('delta',msg=>!!msg.delta.markers)).delta.markers,{})
})

test('quick matching respects public mode, squad size and bot preference', { timeout:5000 }, async t => {
  const connect=await start(t,10)
  const a=await connect(), b=await connect(), c=await connect()
  const br: Config = { ...config, mode:'br', teamSize:2, bots:true }
  a.send({ type:'quick', name:'Atlas', config:br })
  const match=(await a.read('room')).room!
  assert.equal(match.capacity,24)
  assert.equal(match.managed,false)
  a.send({type:'visibility',private:true})
  assert.match((await a.read('error')).message,/host/)
  assert.equal(match.countdown,10)
  b.send({ type:'list' })
  assert.equal((await b.read('rooms')).rooms[0].code,match.code)
  b.send({ type:'quick', name:'Blu', config:br })
  assert.equal((await b.read('room')).room?.code,match.code)
  c.send({ type:'quick', name:'Coast', config:{...br, bots:false} })
  assert.notEqual((await c.read('room')).room?.code, match.code)
  b.send({ type:'ready', value:false })
  await a.read('room', pkt=>pkt.room?.countdown === null)
})

test('host transfer preserves membership and countdown; bot changes require a new ready check', {timeout:6000}, async t=>{
  const connect=await start(t,4)
  const host=await connect(), other=await connect()
  host.send({type:'create',name:'Host',config,private:false})
  const room=(await host.read('room')).room!
  assert(room.managed)
  other.send({type:'join',code:room.code,name:'Member'})
  await other.read('room')
  other.send({type:'remove',id:host.hello.id})
  assert.match((await other.read('error')).message,/host/)
  host.send({type:'ready',value:true})
  other.send({type:'ready',value:true})
  const ready=(await host.read('room',p=>p.room?.countdown===3)).room!
  host.send({type:'visibility',private:true})
  const hidden=(await host.read('room',p=>p.room?.private===true)).room!
  assert.equal(hidden.countdown,3)
  host.send({type:'promote',id:other.hello.id})
  const promoted=(await other.read('room',p=>p.room?.host===other.hello.id)).room!
  assert.deepEqual(promoted.members,ready.members)
  assert.equal(promoted.countdown,3)
  host.send({type:'roster',bots:true,difficulty:'easy'})
  assert.match((await host.read('error')).message,/host/)
  other.send({type:'roster',bots:true,difficulty:'hard'})
  const next=(await host.read('room')).room!
  assert.equal(next.config.bots,true)
  assert.equal(next.config.difficulty,'hard')
  assert.equal(next.countdown,null)
  assert(next.members.every(m=>!m.ready))
  other.send({type:'remove',id:host.hello.id})
  assert.equal((await host.read('room')).room,null)
  assert.match((await host.read('error')).message,/Removed from room/)
  const last=(await other.read('room',p=>p.room?.members.length===1)).room!
  assert.equal(last.members[0].id,other.hello.id)
  assert.equal(last.host,other.hello.id)
})

test('listing subscribers see visibility changes until unlist', {timeout:4000}, async t=>{
  const connect=await start(t)
  const host=await connect(), spectator=await connect()
  host.send({type:'create',name:'Room',config,private:true})
  const room=(await host.read('room')).room!
  spectator.send({type:'list'})
  assert.deepEqual((await spectator.read('rooms')).rooms,[])
  host.send({type:'visibility',private:false})
  const publicList=(await spectator.read('rooms')).rooms
  assert.deepEqual(publicList.map(r=>r.code),[room.code])
  assert(publicList[0].managed)
  host.send({type:'visibility',private:true})
  assert.deepEqual((await spectator.read('rooms')).rooms,[])
  let pushes=0
  spectator.socket.on('message',data=>{ if(JSON.parse(data.toString()).type==='rooms') pushes++ })
  spectator.send({type:'unlist'})
  // Use ordered replies as barriers instead of timing assertions.
  spectator.send({type:'leave'})
  await spectator.read('room')
  host.send({type:'visibility',private:false})
  await host.read('room',p=>p.room?.private===true)
  await host.read('room',p=>p.room?.private===false)
  spectator.send({type:'leave'})
  await spectator.read('room')
  assert.equal(pushes,0)
})

test('host succession skips disconnected members and disconnected promotion is rejected', {timeout:4000}, async t=>{
  const connect=await start(t)
  const a=await connect(), b=await connect(), c=await connect()
  a.send({type:'create',name:'A',config,private:true})
  const {code}=(await a.read('room')).room!
  b.send({type:'join',code,name:'B'})
  await b.read('room')
  c.send({type:'join',code,name:'C'})
  await c.read('room')
  b.socket.close()
  await a.read('room',p=>p.room?.members[1]?.connected===false)
  a.send({type:'promote',id:b.hello.id})
  assert.match((await a.read('error')).message,/disconnected/)
  a.send({type:'leave'})
  const next=(await c.read('room',p=>p.room?.host===c.hello.id)).room!
  assert.deepEqual(next.members.map(p=>p.id),[b.hello.id,c.hello.id])
  c.send({type:'remove',id:b.hello.id})
  await c.read('room',p=>p.room?.members.length===1)
  const b2=await connect(b.hello.token)
  assert(!b2.hello.resumed)
})

test('TDM matchmaking isolates Foundry, lists the correct arenas and resumes with the same map', {timeout:5000}, async t=>{
  const connect=await start(t)
  const legacy=await connect(), first=await connect(), second=await connect(), browse=await connect()
  legacy.send({type:'quick',name:'Lark',config})
  const standard=(await legacy.read('room')).room!
  assert.equal(standard.config.arena,'switchyard')
  const foundry:Config={...config,arena:'foundry'}
  first.send({type:'quick',name:'Cinder',config:foundry})
  const custom=(await first.read('room')).room!
  assert.notEqual(standard.code,custom.code)
  assert.equal(custom.config.arena,'foundry')
  browse.send({type:'list'})
  const listed=(await browse.read('rooms')).rooms
  assert.deepEqual(listed.map(r=>[r.code,r.config.arena]),[
    [standard.code,'switchyard'],[custom.code,'foundry']
  ])
  second.send({type:'quick',name:'Jade',config:foundry})
  assert.equal((await second.read('room')).room!.code,custom.code)
  const {state}=await first.read('state')
  assert.equal(state.config.arena,'foundry')
  for (const p of state.players) {
    assert.equal(p.y,ground('foundry',p.x,p.z))
    assert.notEqual(p.y,ground('tdm',p.x,p.z))
  }
  first.socket.close()
  await second.read('room',pkt=>pkt.room?.members[0].connected===false)
  const rejoined=await connect(first.hello.token)
  assert(rejoined.hello.resumed)
  assert.equal((await rejoined.read('room')).room?.code,custom.code)
  const snapshot=await rejoined.read('state')
  assert.deepEqual(snapshot.state.config,state.config)
  browse.send({type:'quick',name:'Dusk',config:{...config,arena:'unknown'} as unknown as Config})
  assert.match((await browse.read('error')).message,/arena/)
  browse.send({type:'quick',name:'Dusk',config:{...config,arena:'switchyard'}})
  assert.equal((await browse.read('room')).room!.code,standard.code)
})

test('socket input is reconstructed from allowed fields, never trusted as state or latency', () => {
  const input = {
    ...neutral(), hp:999, moveX:99, moveZ:Infinity, actions:['jump','jump','bad'],
    commands:[{op:'drop', id:'__proto__'}, {op:'use',id:'med'}, {op:'take',id:'l1',count:-1}],
    lag:999, pitch:NaN
  }
  assert.deepEqual(parseInput(input as Input), {
    ...neutral(), moveX:1, actions:['jump'], commands:[{op:'use',id:'med'}]
  })
})

test('validated vehicle controls and snapshot deltas keep moving seats and rollovers in sync',()=>{
  for(const seatRequest of [-1,4,1.5,Infinity])
    assert.equal(parseInput({...neutral(),seatRequest})?.seatRequest,undefined)
  const s=createGame({...config,mode:'training',teamSize:1},[{id:'pilot',team:0,name:'Gale'}])
  const p=s.players[0],c=s.cars[0]
  Object.assign(p,{x:c.x+1.85,z:c.z})
  let remote=structuredClone(s)
  function update(input:Partial<Input>){
    step(s,{pilot:parseInput({...neutral(),...input})!},1/30)
    remote=applyDelta(remote,JSON.parse(JSON.stringify(makeDelta(remote,s))))
    assert.deepEqual(remote.cars[0],JSON.parse(JSON.stringify(c)))
    assert.equal(remote.players[0].seat,p.seat)
    assert.deepEqual(remote.players[0].seatReturn,p.seatReturn)
    assert.equal(remote.players[0].car,p.car)
  }
  update({actions:['interact']})
  // Give the progressive launch enough speed to coast through both brakes.
  for(let k=0;k<15;k++)update({sprint:true,moveZ:1})
  const boosted=c.speed
  update({brake:true,moveZ:1})
  assert.ok(c.speed<boosted)
  update({actions:['handbrake']})
  assert.ok(remote.cars[0].handbrake)
  update({actions:['handbrake']})
  assert.ok(!remote.cars[0].handbrake)
  update({seatRequest:1})
  assert.ok(c.speed>0&&p.seat===1)
  update({seatRequest:0})
  assert.equal(remote.players[0].seat,1)
  for(let k=0;k<28;k++)update({})
  update({seatRequest:0})
  assert.equal(remote.players[0].seat,0)
  Object.assign(c,{x:9,z:18,yaw:Math.PI/2,speed:30})
  for(let k=0;k<33;k++)update({})
  assert.equal(Math.abs(remote.cars[0].flip!),Math.PI)
})

test('ordered snapshot changes round-trip player, event, door and loot state', () => {
  const s = createGame({ ...config, mode:'br', teamSize:1, bots:true }, [{id:'test',team:0,name:'Gale'}])
  const before=structuredClone(s)
  const pt={x:1,y:2,z:3}
  before.players[0].mantle={from:pt,to:pt,top:2}
  before.events.push({id:5,kind:'jump',owner:'test',time:0,...pt})
  before.events.push({id:6,kind:'land',owner:'test',time:.2,...pt})
  s.events.push(before.events[1])
  s.time++
  s.loot.splice(0,1)
  s.loot.push({ id:'new', item:'cell', count:23, x:1,y:2,z:3 })
  s.loot[0].count++
  s.loot[1].hp=17
  s.players[0].bag.bandage=3
  s.players[0].task={ kind:'heal', time:1,duration:3 }
  s.events.push({ id:7,kind:'jump',owner:'test',time:1,x:1,y:2,z:3 })
  s.doors.test=true
  const wire = JSON.stringify(makeDelta(before,s))
  assert(wire.length<JSON.stringify(s).length/4)
  assert.equal(JSON.stringify(applyDelta(before,JSON.parse(wire))),JSON.stringify(s))
})

test('server validates both attachment slots and conserves displaced gear when a pack is full',()=>{
  const s=createGame({...config,mode:'training',teamSize:1},[{id:'pilot',name:'Scout',team:0}])
  const player=s.players[0]
  player.bag={bandage:152}
  const transfer={op:'transfer',id:'scope',from:2,slot:1} as const
  const i=parseInput({...neutral(),commands:[
    {...transfer,from:4},{...transfer,slot:-1},{...transfer,from:1.5},
    {...transfer,slot:undefined},transfer
  ]})!
  assert.deepEqual(i.commands,[transfer])
  const before=s.loot.length
  step(s,{pilot:i},1/30)
  assert.deepEqual(player.slots[1]?.mods,['scope'])
  assert.deepEqual(player.slots[2]?.mods,[])
  assert.equal(s.loot.length,before+1)
  assert.equal(s.loot.at(-1)?.item,'dot')
  step(s,{pilot:i},1/30)
  step(s,{pilot:{...neutral(),commands:[{...transfer,from:1,slot:3}]}},1/30)
  assert.deepEqual(player.slots[1]?.mods,['scope'])
  assert.equal(s.loot.length,before+1)
  step(s,{pilot:{...neutral(),commands:[{op:'drop',id:'scope',slot:1}]}},1/30)
  assert.deepEqual(player.slots[1]?.mods,[])
  assert.equal(s.loot.at(-1)?.item,'scope')
})

test('explicit ground and pack destinations survive input parsing, auto-pickup and retries',()=>{
  const s=createGame({...config,mode:'training',teamSize:1},[{id:'pilot',name:'Scout',team:0}])
  const p=s.players[0]
  const tick=(commands:Input['commands']=[])=>{
    step(s,{pilot:parseInput({...neutral(),autoPickup:true,commands})!},1/30)
  }
  const mod={id:'dot',slot:1}
  p.pack=3
  const before=s.loot.length
  p.bag={bandage:152,dot:0}
  tick([{op:'detach',...mod}])
  assert.deepEqual(p.slots[1]?.mods,['dot'])
  assert.equal(s.loot.length,before)
  tick([{op:'drop',...mod}])
  tick([{op:'drop',...mod}])
  for(let i=0;i<12;i++)tick()
  assert.deepEqual(p.slots[1]?.mods,[])
  assert.equal(s.loot.length,before+1)
  const ground=s.loot.at(-1)!
  assert.equal(ground.item,'dot')
  const store={op:'take',id:ground.id,pack:true} as const
  tick([store])
  for(let i=0;i<6;i++)tick()
  assert.equal(s.loot.length,before+1)
  p.bag={bandage:151}
  tick([store,store])
  for(let i=0;i<5;i++)tick()
  assert.equal(p.bag.dot,undefined)
  tick()
  assert.equal(p.bag.dot,1)
  assert.equal(s.loot.length,before)
  assert.deepEqual(p.slots[1]?.mods,[])
})

test('online training sends full health in the first authoritative snapshot', {timeout:5000}, async t=>{
  const client=await (await start(t))()
  client.send({type:'quick',name:'Pilot',config:{...config,mode:'training',teamSize:1}})
  const {state}=await client.read('state')
  assert.equal(state.config.mode,'training')
  const player=state.players.find(p=>p.id===client.hello.id)
  assert.equal(player?.hp,100)
  assert.equal(player?.boost,0)
})

test('a burst preserves fire edges and discrete commands without repeating them', { timeout:5000 }, async t=>{
  const connect=await start(t)
  const client=await connect()
  client.send({type:'quick',name:'Ada',config:{...config,mode:'training'},kit:{...defaultKit(),primary:'pulse'}})
  let {state}=await client.read('state')
  for(let seq=1;seq<=8;seq++) {
    const input=neutral()
    input.fire=seq===1
    if (seq===2 || seq===3) input.actions.push('mode')
    client.send({type:'input',seq,input})
  }
  let ack=0
  while(ack<8) {
    const packet=await client.read('delta')
    state=applyDelta(state,packet.delta)
    ack=packet.ack
  }
  assert.equal(state.players[0].slots[1]?.ammo,29)
  assert.equal(state.players[0].slots[1]?.mode,'single')
  assert.equal(state.events.filter(e=>e.kind==='shot').length,1)
})

test('a gap does not multiply movement and duplicate sequences do not replay', { timeout:5000 }, async t=>{
  const client=await (await start(t))()
  client.send({type:'quick',name:'Jin',config:{...config,mode:'training'}})
  let {state}=await client.read('state')
  const reference=structuredClone(state)
  const input={...neutral(),moveZ:1}
  for (const seq of [1,2]) {
    client.send({type:'input',seq,input})
    client.send({type:'input',seq,input})
    for(let i=0;i<12;i++)step(reference,{[client.hello.id]:i===0?input:neutral()},1/30)
    for(let i=0;i<6;i++) state=applyDelta(state,(await client.read('delta')).delta)
  }
  assert(Math.abs(reference.players[0].z-state.players[0].z)<.001)
})

test('vehicle prediction replays each pending input without mutating the baseline', ()=>{
  const base=createGame({...config,mode:'training'},[{name:'Teo',id:'test',team:0}])
  Object.assign(base.players[0],{motion:'drive',car:base.cars[0].id,seat:0})
  const authoritative=structuredClone(base)
  const local=structuredClone(base.players[0])
  let vehicle=base.cars[0]
  const input={...neutral(),moveZ:1,moveX:.2}
  for(let n=0;n<21;n++){
    step(authoritative,{test:input},1/30)
    vehicle=predict({...base,cars:[vehicle]},local,input,1/30)!
    assert.deepEqual(vehicle,authoritative.cars[0])
  }
  assert.equal(base.cars[0].speed,0)
  assert(vehicle.speed>3)
  assert.equal(local.z,authoritative.players[0].z)
})

test('online fourth-slot ready survives a brief gap, cancels on timeout, and releases once on explicit input', {timeout:14000},async t=>{
  const client=await (await start(t))()
  client.send({type:'quick',name:'Pilot',config:{...config,mode:'training',teamSize:1}})
  let {state}=await client.read('state')
  const actor=()=>state.players.find(p=>p.id===client.hello.id)!
  const send=(seq:number,input:Partial<Input>)=>client.send({type:'input',seq,input:{...neutral(),...input}})
  async function update(){
    const packet=await client.read('delta')
    state=applyDelta(state,packet.delta)
    return packet.ack
  }
  // Walk to a real rack and request a pickup, rather than presuming a free tool.
  assert.equal(actor().slots[4],null)
  const tool=state.loot.find(l=>l.item==='pan')!
  let seq=0
  while(Math.hypot(actor().x-tool.x,actor().z-tool.z)>2.2){
    assert.ok(seq<32)
    send(++seq,{moveZ:1,yaw:Math.atan2(tool.x-actor().x,actor().z-tool.z)})
    while(await update()<seq){}
  }
  send(++seq,{commands:[{op:'take',id:tool.id,slot:4,pickup:'drag'}]})
  while(actor().slot!==4||actor().task)await update()
  const previous=state.loot.length
  send(++seq,{actions:['readyThrow'],fire:true})
  while(await update()<seq){}
  for(let i=0;i<3;i++)await update()
  assert.equal(actor().task?.kind,'meleeThrow')
  assert.equal(actor().task?.held,true)
  while(actor().task)await update()
  assert.equal(actor().slots[4]?.id,'pan')
  assert.equal(state.projectiles.length,0)
  send(++seq,{actions:['readyThrow'],fire:true})
  send(++seq,{fire:false})
  send(seq,{fire:false})
  while(await update()<seq){}
  assert.equal(actor().slots[4],null)
  assert.equal(state.projectiles.length,1)
  assert.equal(state.projectiles[0].thrown,true)
  while(state.projectiles.length)await update()
  assert.equal(state.events.filter(e=>e.kind==='throw').length,1)
  assert.equal(state.loot.length,previous+1)
  assert.equal(state.loot.at(-1)?.item,'pan')
})

for(const gesture of ['kick','punch'] as const)test(`a duplicate online jump ${gesture} is acknowledged once and returns to neutral on landing`, {timeout:6000},async t=>{
  const client=await (await start(t))()
  client.send({type:'quick',name:'Pilot',config:{...config,mode:'training',teamSize:1}})
  let {state}=await client.read('state')
  const actor=()=>state.players[0]
  async function update(){
    const packet=await client.read('delta')
    state=applyDelta(state,packet.delta)
    return packet.ack
  }
  client.send({type:'input',seq:1,input:{...neutral(),actions:['holster']}})
  while(actor().slot||actor().task)await update()
  const input:Input={...neutral(),actions:gesture==='kick'?['jump','kick','kick']:['jump'],fire:gesture==='punch'}
  for(let i=0;i<2;i++)client.send({type:'input',seq:2,input})
  while(await update()<2){}
  assert.ok(actor().jumping)
  assert.equal(actor().melee?.id,gesture)
  assert.equal(actor().melee?.airborne,true)
  while(actor().melee||actor().jumping)await update()
  assert.equal(actor().motion,'ground')
  assert.equal(actor().aim,'hip')
  assert.equal(state.events.filter(e=>e.kind==='melee'&&e.item===gesture).length,1)
})

test('tactical intent is sanitized; no client target, item, path array or sender is trusted',()=>{
  const packet=(tactical:unknown)=>parseInput({...neutral(),tactical} as Input)?.tactical
  assert.deepEqual(packet({op:'ping',kind:'enemy',id:'rival',item:'aid',x:4,y:5,z:6}),{op:'ping'})
  assert.deepEqual(packet({op:'waypoint',x:3,z:4,path:Array(12).fill(1),owner:'rival'}),{op:'waypoint',x:3,z:4})
  assert.deepEqual(packet({op:'clear',owner:'ally'}),{op:'clear'})
  for(const bad of [{op:'enemy'},{op:'marker',x:NaN,z:1},{op:'waypoint',x:'a',z:4},[],null,{}])
    assert.equal(packet(bad),undefined)
})

test('route and ping deltas, both reconnect keyframes and clear are filtered by squad', {timeout:12000},async t=>{
  const connect=await start(t)
  const a=await connect(),b=await connect(),c=await connect()
  a.send({type:'create',name:'Leader',private:true,config})
  const code=(await a.read('room')).room!.code
  b.send({type:'join',name:'Ally',code})
  await b.read('room')
  b.send({type:'team',team:0})
  await b.read('room',p=>p.room!.members[1].team===0)
  c.send({type:'join',name:'Opponent',code})
  assert.notEqual((await c.read('room')).room!.members[2].team,0)
  for(const peer of [a,b,c])peer.send({type:'ready',value:true})
  for(const peer of [a,b,c])assert.deepEqual((await peer.read('state')).state.tactics,{})
  await a.read('delta',m=>m.delta.phase==='playing')
  const send=(seq:number,tactical:Input['tactical'])=>a.send({type:'input',seq,input:{...neutral(),tactical}})
  send(1,{op:'marker',x:15,z:-3})
  send(2,{op:'waypoint',x:7,z:12})
  send(3,{op:'waypoint',x:9,z:13})
  send(4,{op:'ping'})
  const owner=a.hello.id
  const sent=await a.read('delta',m=>m.ack===4)
  const tactics=sent.delta.tactics!
  assert.deepEqual(tactics[owner].path,[{x:7,z:12},{x:9,z:13}])
  assert.ok(tactics[owner].ping||tactics[owner].loot)
  assert.deepEqual((await b.read('delta',m=>m.delta.time===sent.delta.time)).delta.tactics,tactics)
  const rivalDelta=(await c.read('delta',m=>m.delta.time===sent.delta.time)).delta
  assert.deepEqual(rivalDelta.tactics,{})
  assert.deepEqual(rivalDelta.markers,{})
  b.socket.close()
  c.socket.close()
  await a.read('room',m=>m.room!.members.filter(v=>v.connected).length===1)
  const ally=await connect(b.hello.token),rival=await connect(c.hello.token)
  for(let i=0;i<2;i++){
    assert.deepEqual((await ally.read('state')).state.tactics,tactics)
    const state=(await rival.read('state')).state
    assert.deepEqual(state.tactics,{})
    assert.deepEqual(state.markers,{})
  }
  send(5,{op:'clear'})
  const clear=(await ally.read('delta',m=>!!m.delta.tactics)).delta
  assert.deepEqual(clear.tactics,{})
  assert.deepEqual(clear.markers,{})
})

test('Breakwater private duel: two players start, observer seats do not play or block', {timeout:15000}, async t=>{
  const connect=await start(t)
  const [a,b,c,d,e]=await Promise.all(Array.from({length:5},()=>connect()))
  const duel:Config={...config,mode:'ffa',arena:'duel',teamSize:1}
  a.send({type:'quick',config:duel,name:'Host'})
  assert.match((await a.read('error')).message,/private/)
  a.send({type:'create',config:duel,name:'Host',private:false})
  assert.match((await a.read('error')).message,/private/)
  a.send({type:'create',config:{...duel,bots:true},name:'Host',private:true})
  assert.match((await a.read('error')).message,/Invalid/)
  a.send({type:'create',config:duel,name:'Host',private:true})
  const room=(await a.read('room')).room!
  const {code}=room
  assert.equal(room.capacity,4)
  assert.equal(room.private,true)
  a.send({type:'visibility',private:false})
  assert.match((await a.read('error')).message,/fixed/)
  a.send({type:'roster',bots:true,difficulty:'easy'})
  assert.match((await a.read('error')).message,/fixed/)
  a.send({type:'ready',value:true})
  assert.equal((await a.read('room')).room!.countdown,null)
  for (const [i,client] of [b,c,d].entries()){
    client.send({type:'join',code,name:'Guest '+i})
    const joined=(await client.read('room')).room!
    assert.equal(joined.members.find(m=>m.id===client.hello.id)?.team,i+1)
  }
  e.send({type:'join',code,name:'Extra'})
  assert.match((await e.read('error')).message,/full/)
  c.send({type:'ready',value:true})
  c.send({type:'team',team:1})
  b.send({type:'ready',value:true})
  const packets=await Promise.all([a,b,c,d].map(client=>client.read('state')))
  for(const packet of packets){
    assert.deepEqual(packet.state.players.map(p=>p.id),[a.hello.id,b.hello.id])
    assert.deepEqual(packet.state.players.map(p=>p.x),[148,184])
    assert.equal(packet.state.cars.length+packet.state.loot.length,0)
  }
  c.send({type:'leave'})
  await c.read('room',r=>!r.room)
  const active=(await a.read('room',r=>r.room?.members.length===3&&r.room.members.some(m=>m.id===d.hello.id))).room!
  assert.equal(active.members.find(m=>m.id===d.hello.id)?.team,3)
  b.send({type:'leave'})
  const final=await d.read('delta',r=>r.delta.phase==='over')
  assert.equal(final.delta.endReason,'forfeit')
  assert.equal(final.delta.winner,0)
})
