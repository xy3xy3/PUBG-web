import assert from 'node:assert/strict'
import test from 'node:test'
import {WebSocket} from 'ws'
import {applyDelta,createGame,weapon,type ServerPacket,type State} from '@rift/game'
import {broadcast,squadState,type Subscriber} from '../src/broadcast.js'

type Packet=Extract<ServerPacket,{type:'state'|'delta'}>
const wire=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
function room(){
  const state=createGame({mode:'br',teamSize:2,bots:false,seed:42,difficulty:'normal'},
    ['小隊 🪐','A",}\\','B','C'].map((name,i)=>({id:'h'+i,team:i>>1,name})))
  const peers=state.players.map((player,i)=>{
    const frames:string[]=[]
    const socket={readyState:Number(WebSocket.OPEN),bufferedAmount:0,send(line:string){frames.push(line)}}
    const peer:Subscriber={member:{team:player.team,connected:true},ack:i+31,ping:i+18,forceFull:true,socket}
    function receive(){
      assert.equal(frames.length,1)
      const text=frames.shift()!,packet:Packet=JSON.parse(text)
      assert.equal(packet.ack,peer.ack)
      assert.equal(packet.ping,peer.ping)
      return {packet,text}
    }
    return {peer,socket,frames,receive}
  })
  let prev:State|null=null
  return {state,peers,send(next=state){return prev=broadcast(prev,next,peers.map(p=>p.peer))}}
}

test('both teams get only their own routes, including mixed full/delta sends and one-sided clears',()=>{
  const {state:s,peers,send}=room()
  const a={x:11,z:21},b={x:82,z:34}
  s.markers={h0:a,h2:b}
  s.tactics={h1:{path:[a]},h3:{path:[b]}}
  send()
  const replicas:State[]=peers.map(({peer,receive})=>{
    const {packet,text}=receive()
    assert.equal(packet.type,'state')
    assert.ok(Buffer.byteLength(text)>text.length)
    const allowed=peer.member.team?{markers:{h2:b},tactics:{h3:{path:[b]}}}:{markers:{h0:a},tactics:{h1:{path:[a]}}}
    assert.deepEqual(packet.state,wire({...s,...allowed}))
    assert.deepEqual(packet.state,wire(squadState(s,peer.member.team)))
    return packet.state
  })
  // One ally is behind, while both teams edit their own route in place.
  for(const c of peers){c.peer.ack+=10;c.peer.ping+=2}
  peers[0].socket.bufferedAmount=192*1024+1
  s.tactics.h1.path.push({x:22,z:16})
  s.tactics.h3.path.push({x:48,z:32})
  send()
  assert.equal(peers[0].frames.length,0)
  assert.ok(peers[0].peer.forceFull)
  for(const [i,c] of peers.entries()){
    if(!i)continue
    const {packet}=c.receive()
    assert.equal(packet.type,'delta')
    assert.deepEqual(packet.delta.markers,i<2?{h0:a}:{h2:b})
    assert.deepEqual(packet.delta.tactics,i<2?{h1:s.tactics.h1}:{h3:s.tactics.h3})
    replicas[i]=applyDelta(replicas[i],packet.delta)
  }
  peers[0].socket.bufferedAmount=0
  delete s.markers.h0
  delete s.tactics.h1
  send()
  for(const [i,c] of peers.entries()){
    const {packet}=c.receive()
    assert.equal(packet.type,i?'delta':'state')
    const next=packet.type==='state'?packet.state:applyDelta(replicas[i],packet.delta)
    assert.deepEqual(next.markers,i<2?{}:{h2:b})
    assert.deepEqual(next.tactics,i<2?{}:{h3:s.tactics.h3})
    assert.equal(c.peer.forceFull,false)
  }
})

test('a compact baseline tracks nested edits, player unsets, event windows and loose loot changes',()=>{
  const {state:s,peers,send}=room()
  const first=s.loot[0]
  first.item='pulse'
  first.weapon=weapon('pulse',['dot'])
  s.players[0].pickupAt=.25
  s.events=[{id:4,kind:'pickup',owner:'h0',time:1,x:0,y:1,z:2}]
  const baseline=send()!
  const initial=peers.map(c=>c.receive().packet)
  delete s.players[0].pickupAt
  s.players[0].bag.bandage=3
  first.count++
  first.weapon.mods.push('grip')
  s.loot[1].y+=1
  const removed=s.loot.splice(2,1)[0]
  s.loot.push({...removed,id:'next'})
  s.events=[{...s.events[0],id:5}]
  assert.deepEqual(baseline.loot[0].weapon!.mods,['dot'])
  assert.equal(baseline.loot[0].count,first.count-1)
  assert.equal(baseline.players[0].pickupAt,.25)
  send()
  for(const [i,c] of peers.entries()){
    const {packet}=c.receive(),prior=initial[i]
    assert.equal(prior.type,'state')
    assert.equal(packet.type,'delta')
    assert.equal(packet.delta.markers,undefined)
    assert.equal(packet.delta.tactics,undefined)
    assert.deepEqual(packet.delta.remove,[removed.id])
    assert.deepEqual(packet.delta.unset,[[0,'pickupAt']])
    assert.deepEqual(packet.delta.add?.map(l=>l.id),[first.id,s.loot[1].id,'next'])
    assert.equal(packet.delta.firstEvent,5)
    assert.deepEqual(applyDelta(prior.state,packet.delta),wire(s))
  }
})

test('idle rooms release baselines; a return, map change and final frame deliver a consistent state',()=>{
  const {state:s,peers,send}=room()
  send()
  for(const c of peers){c.receive();c.peer.member.connected=false}
  assert.equal(send(),null)
  peers[0].peer.member.connected=true
  peers[1].peer.member.connected=true
  peers[1].socket.readyState=WebSocket.CLOSED
  send()
  assert.equal(peers[0].receive().packet.type,'state')
  assert.equal(peers[1].frames.length,0)
  const range=createGame({mode:'training',teamSize:1,seed:7,difficulty:'easy',bots:false},[{id:'h0',team:0,name:'A'}])
  send(range)
  const next=peers[0].receive().packet
  assert.equal(next.type,'state')
  assert.deepEqual(next.state,wire(range))
  peers[0].socket.bufferedAmount=192*1024+1
  assert.equal(send(range),null)
  range.phase='over'
  send(range)
  const final=peers[0].receive().packet
  assert.equal(final.type,'state')
  assert.equal(final.state.phase,'over')
})
