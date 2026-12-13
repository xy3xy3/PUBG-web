import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket,WebSocketServer} from 'ws'
import {neutral,type ClientPacket,type Car} from '@rift/game'
import {Arena} from '../src/arena.js'
import {parseInput} from '../src/validation.js'

// A real WebSocket round trip drains all preceding messages, so each tick
// below is deterministic even on a busy test worker. No live timer or sleeps.
async function send(ws:WebSocket,...messages:ClientPacket[]){
  for(const m of messages)ws.send(JSON.stringify(m))
  const delivered=once(ws,'pong')
  ws.ping()
  await delivered
}

test('WS: raft presses survive gaps and backpressure, held and duplicate packets never create strokes',
  {timeout:10000},async t=>{
    const arena=new Arena(0)
    const sockets=new WebSocketServer({host:'127.0.0.1',port:0})
    sockets.on('connection',ws=>arena.accept(ws))
    t.after(()=>{
      for(const ws of sockets.clients)ws.terminate()
      sockets.close()
    })
    await once(sockets,'listening')
    const address=sockets.address()
    assert.ok(address&&typeof address!=='string')
    const url='ws://127.0.0.1:'+address.port
    const connect=async()=>{
      const ws=new WebSocket(url)
      await once(ws,'open')
      await send(ws,{type:'hello',token:''})
      return ws
    }
    const a=await connect(),b=await connect()
    await send(a,{type:'create',private:true,name:'Pilot',
      config:{mode:'br',bots:false,seed:4,teamSize:1,difficulty:'normal'}})
    const match=Array.from(arena['rooms'].values())[0]
    await send(b,{type:'join',name:'Crew',code:match.code},{type:'ready',value:true})
    await send(a,{type:'ready',value:true})
    arena.pump(performance.now()+100)
    const s=match.state!
    s.time=0
    s.phase='playing'
    const raft:Car={kind:'raft',id:'raft:1',x:30,z:-428,y:-.21,yaw:Math.PI/2,hp:500,speed:0}
    s.cars.push(raft)
    for(const [seat,p] of s.players.entries())Object.assign(p,{car:raft.id,seat,motion:'drive',y:-.36})
    const frame=(seq:number,moveZ:number):ClientPacket=>({type:'input',seq,input:{...neutral(),moveZ}})
    const row=()=>raft.strokes?.find(r=>r.seat===1)
    const tick=()=>{assert.ok(match.advance());return row()?.left??0}
    await send(b,frame(1,1))
    assert.ok(tick()>0)
    for(let i=0;i<24;i++)tick()
    assert.equal(row()?.held,true)
    assert.equal(row()?.left,0)
    // A duplicate release, an older release and a new held sample are
    // not a second physical press, even after both missing-input paths.
    await send(b,frame(1,0),frame(0,0),frame(2,1))
    assert.equal(tick(),0)
    assert.equal(match.peers[1].ack,2)
    for(let i=0;i<2;i++)tick()
    await send(b,frame(3,1))
    assert.equal(tick(),0)
    // Six tightly packed alternating release/press edges, including a
    // duplicate with the opposite value. Keep each real transition once.
    await send(b,frame(4,0),frame(5,1),frame(5,0),frame(6,0),frame(7,1),frame(8,0),frame(9,1))
    const held:boolean[]=[],durations:number[]=[]
    for(let i=0;i<6;i++){durations.push(tick());held.push(!!row()?.held)}
    assert.deepEqual(held,[false,true,false,true,false,true])
    assert.deepEqual(durations.slice(1).map((v,i)=>v>durations[i]),[true,false,true,false,true])
    assert.equal(match.peers[1].ack,9)
    // A client cannot manufacture 'missing' inputs to hold its latch.
    assert.equal(parseInput({...neutral(),movementGap:true})?.movementGap,undefined)
    await send(b,frame(10,0),frame(11,.41),frame(12,.43))
    tick()
    tick()
    assert.equal(row()?.held,false)
    tick()
    assert.equal(row()?.held,true)
    assert.equal(raft.speed,0,'a passenger cannot drive without the pilot')
  })
