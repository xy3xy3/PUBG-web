import {ground,indoorRange,type Effect,type State,type Vec} from '@rift/game'
import type {DrillTarget} from './rangeDrill.js'

export type IndoorDistance=(typeof indoorRange.distances)[number]
export class IndoorDrill {
  readonly points:{x:number;y:number}[]=[]
  attempts=0
  hits=0
  private lastId:number
  private lastHit=-Infinity
  constructor(readonly distance:IndoorDistance,s:State,private readonly owner:string){
    this.lastId=s.events.at(-1)?.id??0
  }
  inRange(p:Vec){
    return Math.abs(p.x-indoorRange.x)<=3.5 && Math.abs(p.z-indoorRange.z)<=2.25
  }
  target(time:number):DrillTarget{
    const {x,z}=indoorRange
    return {x,y:ground('training',x,z)+1.5,z:z-this.distance,radius:.80,flash:time-this.lastHit<.14}
  }
  update(s:State){
    const p=s.players.find(p=>p.id===this.owner)
    if(s.config.mode!=='training'||s.phase==='over'||!p?.alive||p.down||p.car||!this.inRange(p))return false
    for(const e of s.events){
      if(e.id<=this.lastId)continue
      this.lastId=e.id
      if(e.kind!=='shot'||e.owner!==this.owner||!e.end)continue
      this.attempts++
      const hit=indoorImpact(e,this.target(e.time))
      if(hit&&Math.hypot(hit.x,hit.y)<=1){
        this.hits++
        this.points.push(hit)
        if(this.points.length>40)this.points.shift()
        this.lastHit=e.time
      }
    }
    return true
  }
}

// Use the game's completed trace: walls and other solid objects stop it.
export function indoorImpact(e:Effect,t:DrillTarget){
  if(!e.end||e.z<=t.z||e.end.z>t.z)return
  const k=(t.z-e.z)/(e.end.z-e.z)
  if(k<0||k>1)return
  return {x:(e.x+(e.end.x-e.x)*k-t.x)/t.radius,y:(e.y+(e.end.y-e.y)*k-t.y)/t.radius}
}
