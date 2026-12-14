import {WebSocket} from 'ws'
import {keyframe,localLoot,lootChanges,viewFor,type LootWindow} from './interest.js'
import {makeDelta,type Member,type State} from '@rift/game'

// Keep a wire-only view of the peer; the input queue never leaves Arena.
export type Subscriber={
  member:Pick<Member,'connected'|'team'>&{id?:string}
  socket:{readonly bufferedAmount:number;readonly readyState:number;send(frame:string):void}
  forceFull:boolean;ack:number;ping:number
}

function squadData(state:State,team:number){
  const markers:State['markers']={},tactics:State['tactics']={}
  for(const p of state.players){
    if(p.team!==team)continue
    if(state.markers[p.id])markers[p.id]=state.markers[p.id]
    if(state.tactics[p.id])tactics[p.id]=state.tactics[p.id]
  }
  return {markers,tactics}
}

// Reconnect sends an immediate keyframe outside the regular broadcast.
export const squadState=(s:State,team:number,id?:string)=>({
  ...s,...squadData(s,team),loot:localLoot(s,viewFor(s,id))
})

// Keep one serialized room body and one private suffix per team. Append
// only the per-window loot fields; all values go through JSON.stringify.
function encode(state:State,previous?:State){
  const delta=previous?makeDelta(previous,state):undefined
  const changes=previous&&delta?lootChanges(previous,state,delta):undefined
  const {markers,tactics,...rest}=delta??state
  const common=JSON.stringify({...rest,loot:undefined,add:undefined,remove:undefined})
  const byTeam=new Map<number,string>()
  const bodies=new Map<string,string>()
  return (team:number,next:LootWindow,prior?:LootWindow)=>{
    let body=common
    if(markers||tactics){
      let cached=byTeam.get(team)
      if(!cached){
        cached=common.slice(0,-1)+','+JSON.stringify(squadData(state,team)).slice(1)
        byTeam.set(team,cached)
      }
      body=cached
    }
    if(delta&&!delta.add&&!delta.remove&&prior?.view===next.view){
      next.seen=prior.seen
      return body
    }
    const shared=typeof next.view==='string'&&(!prior||prior.view===next.view)?next.view:undefined
    let suffix=shared&&bodies.get(shared)
    if(suffix===undefined){
      const fields=changes&&prior?changes(prior,next):keyframe(state,next)
      suffix=JSON.stringify(fields).slice(1)
      if(shared)bodies.set(shared,suffix)
    }
    return suffix==='}'?body:body.slice(0,-1)+','+suffix
  }
}

// Only a snapshot that was actually sent can seed the next patch. Weak
// keys keep per-room windows out of the simulation, wire and old sessions.
const windows=new WeakMap<State,WeakMap<Subscriber,LootWindow>>()

function baseline(state:State):State{
  // Loose loot dominates the island keyframe. Its only nested value is
  // weapon; preserve an independent copy even for in-place count changes,
  // falling crates, moved items and changes to stored customizations.
  const {loot,...dynamic}=state
  return {...structuredClone(dynamic),loot:loot.map(l=>l.weapon?structuredClone(l):{...l})}
}

export function broadcast(previous:State|null,state:State,peers:readonly Subscriber[]):State|null{
  if(previous?.matchId!==state.matchId)previous=null
  const last=previous&&windows.get(previous),next=new WeakMap<Subscriber,LootWindow>()
  let full:ReturnType<typeof encode>|undefined,patch:ReturnType<typeof encode>|undefined
  for(const peer of peers){
    const {socket,member,ack,ping}=peer
    if(!member.connected||socket.readyState!==WebSocket.OPEN)continue
    if(socket.bufferedAmount>192*1024&&state.phase!=='over'){
      peer.forceFull=true
      continue
    }
    let type:'state'|'delta',body:string
    const prior=last?.get(peer)
    const window={view:viewFor(state,member.id,peer.forceFull?undefined:prior?.view)}
    if(!previous||peer.forceFull||prior===undefined){
      type='state'
      body=(full??=encode(state))(member.team,window)
    }else{
      type='delta'
      body=(patch??=encode(state,previous))(member.team,window,prior)
    }
    // Individual acknowledgments and latency remain outside the cached body.
    const header=JSON.stringify({type,ack,ping})
    socket.send(header.slice(0,-1)+',"'+type+'":'+body+'}')
    next.set(peer,window)
    peer.forceFull=false
  }
  // Nothing was sent: discard the stale baseline. Returning recipients must
  // receive a keyframe, never a patch against a snapshot they did not get.
  if(!full&&!patch)return null
  const snapshot=baseline(state)
  windows.set(snapshot,next)
  return snapshot
}
