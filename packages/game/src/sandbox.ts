import {clear} from './collision.js'
import {mapId,type Player,type State} from './types.js'
import {ground,world} from './world.js'

// Only the local simulation or the room authority registers a roster. Neither
// network snapshots nor config fields carry the right to run sandbox actions.
const sessions=new WeakMap<State,Map<string,Player>>()

export const isSandboxSession=(s:State)=>sessions.has(s)

// Omitting the id is for single-player callers. Servers pass their authenticated
// peer id, and check host-only permissions in the room before spawning objects.
export function sandboxPlayer(s:State,id?:string):Player|undefined {
  const roster=sessions.get(s)
  if(!roster)return
  const p=id===undefined?s.players.find(q=>roster.get(q.id)===q&&q.alive):roster.get(id)
  return p&&p.alive&&!p.bot&&s.players.includes(p)?p:undefined
}

// Called only by the explicit sandbox factory after normal BR world generation.
// Prefer the central cross street, with authored pads as a fallback if blocked.
export function beginSandbox(s:State){
  const layout=mapId(s.config)
  const {places,spawns,radius}=world(layout)
  const roster=new Map<string,Player>()
  for(const {x:cx,z} of [...places,...spawns]){
    for(const offset of [0,-2,2,-4]){
      const x=cx+offset,y=ground(layout,x,z)
      if(y<=0||!clear(s,x,y,z,2.5,1))continue
      if(s.players.some(p=>roster.has(p.id)&&Math.hypot(p.x-x,p.z-z)<1.5))continue
      const p=s.players[roster.size]
      p.x=x;p.y=y;p.z=z;p.yaw=0;p.motion='ground'
      roster.set(p.id,p)
      if(roster.size===s.players.length)break
    }
    if(roster.size===s.players.length)break
  }
  if(roster.size!==s.players.length)throw new Error('No open sandbox spawn on this island')
  // Cover the square map, including corners. A zero radius would still draw
  // a blue wall and send NPCs to the middle of an imaginary closing circle.
  s.zone.radius=radius*Math.SQRT2
  s.time=0
  s.remaining=0
  s.phase='playing'
  sessions.set(s,roster)
  return s
}

// An actual leave, not a transient disconnect. The vehicle keeps its momentum
// and other passengers. Never produce an elimination or a death crate.
export function removeSandboxPlayer(s:State,id:string){
  const p=sandboxPlayer(s,id)
  if(!p)return false
  sessions.get(s)!.delete(id)
  s.players.splice(s.players.indexOf(p),1)
  delete s.markers[id]
  delete s.tactics[id]
  for(const car of s.cars){
    if(car.ignitionDriver===id){
      delete car.ignitionDriver
      delete car.ignitionHold
      delete car.ignitionNeedsRelease
    }
    if(car.launch?.driver===id)delete car.launch
    if(car.strokes)car.strokes=car.strokes.filter(stroke=>stroke.id!==id)
    if(car.contacts)car.contacts=car.contacts.filter(contact=>contact!==id)
  }
  return true
}
