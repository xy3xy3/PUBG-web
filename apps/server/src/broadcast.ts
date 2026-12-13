import {WebSocket} from 'ws'
import {makeDelta,type Member,type State} from '@rift/game'

// Keep a wire-only view of the peer; the input queue never leaves Arena.
export type Subscriber={
  member:Pick<Member,'connected'|'team'>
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
export const squadState=(s:State,team:number)=>({...s,...squadData(s,team)})

// Serialize common fields once per snapshot kind. Never put unfiltered
// markers or tactics into the shared string, even for a one-person room.
function encode(state:State,payload:State|ReturnType<typeof makeDelta>){
  if(!payload.markers&&!payload.tactics){
    const body=JSON.stringify(payload)
    return (_team:number)=>body
  }
  const {markers,tactics,...shared}=payload
  const prefix=JSON.stringify(shared).slice(0,-1)+','
  const byTeam=new Map<number,string>()
  return (team:number)=>{
    let body=byTeam.get(team)
    if(!body){
      // Both halves are JSON objects with known fields. Join only the
      // delimiters; every value, including user text, goes through stringify.
      body=prefix+JSON.stringify(squadData(state,team)).slice(1)
      byTeam.set(team,body)
    }
    return body
  }
}

function baseline(state:State):State{
  // Loose loot dominates the island keyframe. Its only nested value is
  // weapon; preserve an independent copy even for in-place count changes,
  // falling crates, moved items and changes to stored customizations.
  const {loot,...dynamic}=state
  return {...structuredClone(dynamic),loot:loot.map(l=>l.weapon?structuredClone(l):{...l})}
}

export function broadcast(previous:State|null,state:State,peers:readonly Subscriber[]):State|null{
  if(previous?.matchId!==state.matchId)previous=null
  let full:ReturnType<typeof encode>|undefined,patch:ReturnType<typeof encode>|undefined
  for(const peer of peers){
    const {socket,member,ack,ping}=peer
    if(!member.connected||socket.readyState!==WebSocket.OPEN)continue
    if(socket.bufferedAmount>192*1024&&state.phase!=='over'){
      peer.forceFull=true
      continue
    }
    let type:'state'|'delta',body:string
    if(!previous||peer.forceFull){
      type='state'
      body=(full??=encode(state,state))(member.team)
    }else{
      type='delta'
      body=(patch??=encode(state,makeDelta(previous,state)))(member.team)
    }
    // Individual acknowledgments and latency remain outside the cached body.
    const header=JSON.stringify({type,ack,ping})
    socket.send(header.slice(0,-1)+',"'+type+'":'+body+'}')
    peer.forceFull=false
  }
  // Nothing was sent: discard the stale baseline. Returning recipients must
  // receive a keyframe, never a patch against a snapshot they did not get.
  return full||patch?baseline(state):null
}
