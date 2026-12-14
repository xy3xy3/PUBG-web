import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket,WebSocketServer} from 'ws'
import {neutral,NETWORK_HZ,step,type Input,type ClientPacket} from '@rift/game'
import {ride} from '../../../packages/game/src/movement.js'
import {Arena} from '../src/arena.js'

test('WS: queued passenger seat taps, genuine brake edges and engine-cut holds survive jitter',
  {timeout:10000},async t=>{
    const arena=new Arena(0)
    const server=new WebSocketServer({host:'127.0.0.1',port:0})
    server.on('connection',ws=>arena.accept(ws))
    t.after(()=>{
      for(const ws of server.clients)ws.terminate()
      server.close()
    })
    await once(server,'listening')
    const address=server.address()
    assert.ok(address&&typeof address!=='string')
    const ws=new WebSocket('ws://127.0.0.1:'+address.port)
    await once(ws,'open')
    async function send(...packets:ClientPacket[]){
      for(const packet of packets)ws.send(JSON.stringify(packet))
      const pong=once(ws,'pong')
      ws.ping()
      await pong
    }
    await send({type:'hello',token:''},{type:'quick',name:'Pilot',
      config:{mode:'training',bots:true,difficulty:'normal',teamSize:1,seed:7}})
    arena.pump(performance.now()+100)
    const match=[...arena['rooms'].values()][0],state=match.state!,peer=match.peers[0]
    const p=state.players.find(p=>p.id===peer.id)!,c=state.cars[0]
    state.phase='playing';state.players=[p];state.cars=[c]
    c.speed=0;c.fuel=55;c.engineOff=true
    assert.ok(ride(state,p,c,1))
    const frame=(seq:number,extra:Partial<Input>={}):ClientPacket=>({type:'input',seq,input:{...neutral(),...extra}})
    const tick=()=>{
      const input=peer.consume(state)
      step(state,{[peer.id]:input},1/NETWORK_HZ)
      return input
    }
    // A seat tap is not a continuous movement sample, even with no other action.
    await send(frame(1,{seatRequest:0}),frame(2),frame(3),frame(4),frame(5))
    assert.equal(tick().seatRequest,0)
    assert.equal(p.seat,0)
    for(let n=0;n<3;n++)assert.equal(tick().seatRequest,undefined)
    assert.equal(peer.ack,5)
    assert.ok(c.engineOff)
    // Once the driver cuts power while holding forward, neither a short
    // coasting gap nor the longer neutral fallback counts as releasing W.
    const hold={moveZ:1,brake:true}
    await send(frame(6,{actions:['engine']}),frame(7,{...hold,actions:['engine']}))
    tick();tick()
    assert.ok(c.engineOff&&c.ignitionNeedsRelease)
    for(let n=0;n<4;n++){
      assert.equal(tick().movementGap,true)
      assert.ok(c.ignitionNeedsRelease)
    }
    for(let n=8;n<16;n++){await send(frame(n,hold));tick()}
    assert.ok(c.engineOff&&c.ignitionNeedsRelease)
    // A genuine release + re-press must survive compaction, including
    // the throttle boundary for pre-loading, Shift and Space transitions.
    await send(frame(16,{moveZ:0,brake:true}),frame(17,{moveZ:.45,brake:true}),
      frame(18,hold),frame(19,{...hold,sprint:true}),frame(20,{moveZ:1,sprint:true}),frame(21,hold))
    assert.deepEqual(Array.from({length:6},()=>{
      const i=tick()
      return [peer.ack,i.moveZ,!!i.brake,i.sprint]
    }),[[16,0,true,false],[17,.45,true,false],[18,1,true,false],[19,1,true,true],[20,1,false,true],[21,1,true,false]])
    assert.ok(c.engineOff&&!c.ignitionNeedsRelease)
    for(let n=22;n<25;n++){await send(frame(n,hold));tick()}
    assert.ok(!c.engineOff&&!c.launch&&c.speed===0)
    for(let n=0;n<NETWORK_HZ;n++)tick() // let the previous passenger seat unlock
    // A full queue of alternating edges is still capped at 12 without
    // dropping the only seat choice in favour of an analog edge.
    await send(frame(25,{seatRequest:1}),...Array.from({length:14},(_,i)=>frame(26+i,{moveZ:i%2?0:1})))
    assert.equal(tick().seatRequest,1)
    assert.equal(p.seat,1)
    for(let n=0;n<11;n++)tick()
    assert.equal(peer.ack,39)
  })
