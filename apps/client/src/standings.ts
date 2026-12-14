import {duelObserver,mapId,mapNames,type Room,type State,type Player,type MapId} from '@rift/game'

export function canReport(s:State,player:Player){
  return s.phase==='over'||(s.config.mode==='br'&&!player.alive&&player.placement!==undefined)
}
// Spectators occupy a room seat, not an actor in the authoritative state.
// The local viewport still needs an identity distinct from both contestants.
export function galleryViewer(s:State,id:string,room:Room|null):Player|undefined{
  const m=room?.members.find(v=>v.id===id)
  if(!m||!duelObserver(s.config,m.team)||!s.players.length)return
  return {...s.players[0],id,name:m.name,team:m.team,alive:false,respawn:-1,slot:0,
    bag:{},slots:[],task:null,kills:0,deaths:0,damage:0,revives:0}
}
export function spectators(s:State,p:Player){
  if(duelObserver(s.config,p.team)&&s.phase!=='over')return s.players
  if(s.config.mode!=='br'||p.alive||s.phase==='over')return []
  const team=s.players.filter(v=>v.team===p.team&&v.alive)
  return team.length?team:s.players.filter(v=>v.alive)
}

// A departing human can be handed to AI. Only native bots spawned by
// createGame have bot<number> IDs; don't expose a former opponent's pack.
export function canWatchPack(s:State,viewer:Player,target:Player){
  return (target.team===viewer.team||target.bot&&/^bot\d+$/.test(target.id))&&
    spectators(s,viewer).includes(target)
}

export class Observer {
  private id=''
  follow(s:State,p:Player,delta=0){
    const list=spectators(s,p)
    if(!list.length){this.id='';return p}
    let index=list.findIndex(v=>v.id===this.id)
    if(index<0)index=Math.max(0,list.findIndex(v=>v.id===p.eliminatedBy))
    const selected=list[(index+delta+list.length)%list.length]
    this.id=selected.id
    return selected
  }
}

export type Result={
  id:string; map:MapId; outcome:'Victory'|'Defeat'|'Draw'; placement:number; teams:number
  kills:number; damage:number; deaths:number; revives:number; seconds:number
}
type Career={wins:number;matches:number;kills:number;damage:number;deaths:number;revives:number;recent:Result[]}

export function result(s:State,p:Player):Result{
  const br=s.config.mode==='br'
  const outcome=s.winner===p.team?'Victory':s.phase==='over'&&s.winner===null?'Draw':'Defeat'
  return {
    id:s.matchId,map:mapId(s.config),outcome,placement:p.placement??0,teams:new Set(s.players.map(v=>v.team)).size,
    kills:p.kills,damage:Math.round(p.damage),deaths:p.deaths,revives:p.revives,
    seconds:Math.max(0,Math.floor((br?p.eliminatedAt:undefined)??s.time))
  }
}
export function record(raw:string|null):Career{
  const career:Career={wins:0,matches:0,kills:0,damage:0,deaths:0,revives:0,recent:[]}
  try{
    const data=JSON.parse(raw??'null')
    if(!data)return career
    for(const k of ['wins','matches','kills','damage','deaths','revives'] as const)
      if(Number.isFinite(data[k]))career[k]=Math.max(0,Math.round(data[k]))
    if(Array.isArray(data.recent))career.recent=data.recent.filter((r:Result)=>
      r&&typeof r.id==='string'&&Object.hasOwn(mapNames,r.map)&&['Victory','Defeat','Draw'].includes(r.outcome)&&
      [r.kills,r.damage,r.deaths,r.revives,r.seconds,r.placement,r.teams].every(Number.isFinite)
    ).slice(0,30)
  }catch{ /* Discard a malformed local profile without interrupting a match. */ }
  return career
}
export function updateRecord(career:Career,entry:Result):Career{
  const prior=career.recent.find(r=>r.id===entry.id)
  // Reconnection and the final board can deliver the same match again.
  const totals={...career}
  totals.matches+=prior?0:1
  totals.wins+=Number(entry.outcome==='Victory')-Number(prior?.outcome==='Victory')
  for(const stat of ['kills','damage','deaths','revives'] as const)totals[stat]+=entry[stat]-(prior?.[stat]??0)
  totals.recent=[entry,...career.recent.filter(r=>r.id!==entry.id)].slice(0,30)
  return totals
}
export const duration=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
