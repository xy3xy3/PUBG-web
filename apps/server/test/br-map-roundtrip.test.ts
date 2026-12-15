import assert from 'node:assert/strict'
import {on,once} from 'node:events'
import test,{type TestContext} from 'node:test'
import {WebSocket} from 'ws'
import {mapId,type ClientPacket,type Config,type ServerPacket} from '@rift/game'
import {createArena} from '../src/http.js'

async function openServer(t:TestContext,countdown=15){
  const app=createArena(countdown)
  t.after(()=>app.close())
  app.server.listen(0,'127.0.0.1')
  await once(app.server,'listening')
  const addr=app.server.address()
  assert(addr&&typeof addr!=='string')
  return async ()=>{
    const ws=new WebSocket(`ws://127.0.0.1:${addr.port}/ws`)
    t.after(()=>ws.terminate())
    const incoming=on(ws,'message',{close:['close']})
    await once(ws,'open')
    const send=(p:ClientPacket)=>ws.send(JSON.stringify(p))
    const until=async<K extends ServerPacket['type']>(kind:K,
      predicate?:(p:Extract<ServerPacket,{type:K}>)=>boolean)=>{
      while(true){
        const n=await incoming.next()
        if(n.done)throw Error('Connection ended before '+kind)
        const p=JSON.parse(n.value[0].toString()) as ServerPacket
        if(p.type==='error') throw Error(p.message)
        if(p.type===kind&&(!predicate||predicate(p as Extract<ServerPacket,{type:K}>)))
          return p as Extract<ServerPacket,{type:K}>
      }
    }
    send({type:'hello',token:''})
    const hello=await until('hello')
    return {send,until,hello}
  }
}
const mk=(teamSize:1|2|4,brMap:'br'|'sanhok'):Config=>
  ({mode:'br',brMap,teamSize,bots:false,difficulty:'normal',seed:91})

test('public BR matching keeps all three team sizes and the two islands independent',{timeout:7000},async t=>{
  const connect=await openServer(t)
  const rooms=new Map<string,string>()
  for(const map of ['br','sanhok'] as const)for(const size of [1,2,4] as const){
    const p=await connect()
    p.send({type:'quick',config:mk(size,map),name:'Sample'})
    const {room}=await p.until('room',p=>!!p.room)
    assert(room)
    assert.equal(room.capacity,100)
    assert.equal(room.config.teamSize,size)
    assert.equal(mapId(room.config),map)
    rooms.set(map+'/'+size,room.code)
  }
  assert.equal(new Set(rooms.values()).size,6)
  const p=await connect()
  p.send({type:'quick',config:mk(4,'sanhok'),name:'Another'})
  assert.equal((await p.until('room',p=>!!p.room)).room?.code,rooms.get('sanhok/4'))
})

test('an invited private squad starts on the selected island on every client',{timeout:11000},async t=>{
  const connect=await openServer(t,0)
  const a=await connect(),b=await connect()
  a.send({type:'create',private:true,config:{...mk(4,'sanhok'),bots:true},name:'One'})
  const r=(await a.until('room',p=>!!p.room)).room!
  b.send({type:'join',code:r.code,name:'Two'})
  const joined=(await b.until('room',p=>p.room?.members.length===2)).room!
  assert.equal(joined.config.teamSize,4)
  assert.equal(mapId(joined.config),'sanhok')
  assert.equal(joined.members[0].team,joined.members[1].team)
  a.send({type:'ready',value:true})
  b.send({type:'ready',value:true})
  const states=await Promise.all([a.until('state'),b.until('state')])
  for(const {state} of states){
    assert.equal(mapId(state.config),'sanhok')
    assert.equal(state.config.teamSize,4)
    assert.equal(state.players.length,100)
    assert.equal(state.players.filter(p=>p.bot).length,98)
    assert.equal(state.players.find(p=>p.id===a.hello.id)?.motion,'plane')
    assert.equal(state.players.find(p=>p.id===b.hello.id)?.motion,'plane')
  }
  assert.deepEqual(states[0].state.flight,states[1].state.flight)
})
