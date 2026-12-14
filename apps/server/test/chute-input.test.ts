import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket,WebSocketServer} from 'ws'
import {neutral,type ClientPacket} from '@rift/game'
import {Arena} from '../src/arena.js'

test('WS: only a live canopy preserves signed steering edges during input compaction',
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
    // No interval: a pong tells us every frame in this burst reached the
    // real validator and queue before we allow the next simulation tick.
    async function send(...packets:ClientPacket[]){
      for(const packet of packets)ws.send(JSON.stringify(packet))
      const pong=once(ws,'pong')
      ws.ping()
      await pong
    }
    await send({type:'hello',token:''},{type:'quick',name:'Pilot',
      config:{mode:'br',bots:true,difficulty:'normal',teamSize:1,seed:7}})
    arena.pump(performance.now()+100)
    const match=[...arena['rooms'].values()][0]
    const state=match.state!,peer=match.peers[0]
    const p=state.players.find(p=>p.id===peer.id)!
    state.phase='playing'
    Object.assign(p,{x:0,y:160,z:0,motion:'chute',deploy:1})
    const frame=(seq:number,moveX:number):ClientPacket=>({type:'input',seq,input:{...neutral(),moveX}})
    const burst=(start:number,...values:number[])=>send(...values.map((v,i)=>frame(start+i,v)))
    const drain=(n:number)=>Array.from({length:n},()=>{
      const {moveX}=peer.consume(state)
      return [peer.ack,moveX]
    })
    await burst(1,-1,0,1,-1,0,1,0,0,0,0)
    await send(frame(10,1),frame(2,-1))
    assert.ok(match.advance())
    assert.equal(peer.ack,1)
    assert.ok(p.wing!.turn<0)
    assert.deepEqual(drain(7),[[2,0],[3,1],[4,-1],[5,0],[6,1],[7,0],[10,0]])
    // Small analog jitter and a held direction can still coalesce.
    await burst(11,-.09,.1,.11,.94,-.15,.03,0)
    assert.deepEqual(drain(4),[[13,.11],[15,-.15],[16,.03],[17,0]])
    // Even a continuous stream of reversals cannot exceed the hard limit.
    const edges=Array.from({length:14},(_,i)=>i%2?-1:1)
    await burst(18,...edges)
    assert.deepEqual(drain(12),edges.slice(2).map((x,i)=>[20+i,x]))
    await send(frame(31,1),frame(30,-1))
    assert.deepEqual(drain(3),[[31,0],[31,0],[31,0]])
    for(const [i,motion] of (['fall','ground','chute'] as const).entries()){
      p.motion=motion
      p.alive=motion!=='chute'
      const start=32+i*8
      await burst(start,...edges.slice(0,8))
      assert.deepEqual(drain(4),edges.slice(4,8).map((x,j)=>[start+4+j,x]))
    }
  })
