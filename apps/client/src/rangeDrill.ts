import {ground,world,type Effect,type State,type Vec} from '@rift/game'

export type DrillMode='moving'|'popup'
export type DrillTarget=Vec & {radius:number; flash:boolean}
export type DrillScore={hits:number; attempts:number; firstMs?:number}
export const drillMs=30_000
const slotMs=1500
export const accuracy=(s:DrillScore)=>s.attempts?Math.round(100*s.hits/s.attempts):0

// Holograms are local to the practice station. The rendered disc and its
// scoring plane use exactly the same position and radius at each game tick.
function intersects(e:Effect,target:DrillTarget){
  if(!e.end||e.end.z>=e.z)return false
  const k=(target.z-e.z)/(e.end.z-e.z)
  return k>=0&&k<=1&&Math.hypot(e.x+k*(e.end.x-e.x)-target.x,e.y+k*(e.end.y-e.y)-target.y)<=target.radius
}

export class RangeDrill {
  private readonly station=world('training').places.find(p=>p.name==='Range')!
  private readonly start:number
  private lastId:number
  private lastHit=-Infinity
  private readonly slots:{x:number;y:number}[]=[]
  readonly score:DrillScore={hits:0,attempts:0}
  constructor(readonly mode:DrillMode,s:State,private owner:string,random=Math.random){
    this.start=s.time+2
    this.lastId=s.events.at(-1)?.id??0
    if(mode==='popup'){
      for(let i=0;i<drillMs/slotMs;i++){
        const x=random()*7.2-3.6
        const prev=this.slots.at(-1)
        this.slots.push({x:prev&&Math.abs(prev.x-x)<1.5?(x<0?x+3.6:x-3.6):x,y:1+random()*1.6})
      }
    }
  }
  inRange(p:Vec){return Math.hypot(p.x-this.station.x,p.z-this.station.z)<=6}
  elapsed(time:number){return Math.round((time-this.start)*1000)}
  target(time:number):DrillTarget|undefined{
    const ms=this.elapsed(time)
    if(ms<0||ms>=drillMs)return
    const i=Math.floor(ms/slotMs)
    if(this.mode==='popup'&&(ms%slotMs>=1200||Math.floor(this.lastHit/slotMs)===i))return
    const pos=this.slots[i]??{x:3.6*Math.sin(ms*.00145),y:1.6}
    const x=this.station.x+pos.x,z=this.station.z-15
    return {x,y:ground('training',x,z)+pos.y,z,radius:.7,flash:ms-this.lastHit<140}
  }
  update(s:State){
    const p=s.players.find(a=>a.id===this.owner)
    if(s.config.mode!=='training'||s.phase==='over'||!p||!p.alive||p.bot||p.down||p.car||
        !this.inRange(p))return 'cancelled'
    for(const e of s.events){
      if(e.id<=this.lastId)continue
      this.lastId=e.id
      // One authoritative trace per discharge, including for spread patterns.
      // Never count pointer clicks, other actors, or damage to a dummy behind it.
      if(e.kind!=='shot'||e.owner!==this.owner||!e.end)continue
      const ms=this.elapsed(e.time)
      if(ms<0||ms>=drillMs)continue
      this.score.attempts++
      const target=this.target(e.time)
      if(!target||!intersects(e,target))continue
      this.lastHit=ms
      this.score.firstMs??=ms
      this.score.hits++
    }
    return this.elapsed(s.time)>=drillMs?'complete':'active'
  }
}

const storageKey=(mode:DrillMode)=>'riftfall.range.v1.'+mode
export function drillBest(mode:DrillMode,storage?:Pick<Storage,'getItem'>):DrillScore|undefined{
  try{
    const raw=(storage??localStorage).getItem(storageKey(mode))
    if(!raw)return
    const {hits,attempts,firstMs}=JSON.parse(raw)
    if([hits,attempts,firstMs].every(Number.isSafeInteger)&&hits>0&&hits<=attempts&&firstMs>=0&&firstMs<drillMs)
      return {hits,attempts,firstMs}
  }catch{/* Private browsing or invalid data: just omit the previous record. */}
}

export function saveDrillBest(mode:DrillMode,s:DrillScore,storage?:Pick<Storage,'getItem'|'setItem'>){
  const best=drillBest(mode,storage)
  if(!s.hits||s.firstMs===undefined)return best
  if(best&&(best.hits>s.hits||best.hits===s.hits&&(best.attempts<s.attempts||
      best.attempts===s.attempts&&(best.firstMs??Infinity)<=s.firstMs)))return best
  try{
    const db=storage??localStorage
    db.setItem(storageKey(mode),JSON.stringify(s))
    return s
  }catch{return best}
}
