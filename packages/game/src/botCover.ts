import {beam,clear,eye,floor,hitBox,solids,trace} from './collision.js'
import {clamp,distance} from './events.js'
import type {Box,Player,Point,State,Vec} from './types.js'

type CoverSpot={hide:Vec;peek:Vec;viaPeek:boolean}
export type CoverPlan=CoverSpot & {contact:string;until:number;restUntil?:number}

const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const shelter=new Set(['crate','cargo','fence','sill','wall','lockers','bunk','vat','rock','pine','stack'])

// Only small local sidesteps on the same floor. Test the whole corridor at
// avatar width; a valid end position beyond a wall is not a valid route.
function walkable(s:State,a:Vec,b:Vec){
  const n=Math.ceil(gap(a,b)/.5)
  for(let k=1;k<n;k++){
    const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n
    const y=floor(s,x,z,a.y+.4)
    if(Math.abs(y-a.y)>.4||!clear(s,x,y,z,1.82,.4))return false
  }
  return true
}

function position(s:State,p:Player,x:number,z:number):Vec|undefined{
  if(s.config.mode==='br'&&Math.hypot(x-s.zone.x,z-s.zone.z)>s.zone.radius*.89)return
  const y=floor(s,x,z,p.y+.4)
  if(y<0||Math.abs(p.y-y)>.4||!clear(s,x,y,z,1.82,.42))return
  if(s.areas.some(a=>a.kind!=='smoke'&&Math.hypot(a.x-x,a.z-z)<a.radius+.5))return
  if(s.players.some(a=>a!==p&&a.alive&&a.team===p.team&&Math.abs(a.y-y)<1.8&&Math.hypot(x-a.x,z-a.z)<.8))return
  return {x,y,z}
}

function spot(s:State,p:Player,source:Vec,b:Box):CoverSpot|undefined{
  const dx=b.x-source.x,dz=b.z-source.z
  const side=Math.abs(dx)>Math.abs(dz)
  const along=side?dx:dz, across=side?dz:dx
  if(Math.abs(along)<1)return
  const depth=(side?b.w:b.d)/2+.8,width=(side?b.d:b.w)/2
  const axis=(side?b.x:b.z)+Math.sign(along)*depth
  const center=side?b.z:b.x, offset=across*depth/Math.abs(along)
  const at=(u:number)=>side?position(s,p,axis,center+u):position(s,p,center+u,axis)
  const playerOffset=(side?p.z:p.x)-center-offset
  const margin=Math.max(0,width-.45)
  const hide=at(offset+clamp(playerOffset,-margin,margin))
  if(!hide||gap(p,hide)>6.5)return
  // Validate the selected solid itself, not a smoke cloud or an unrelated
  // wall down the lane. Match the crouching and standing camera heights.
  const low={...hide,y:hide.y+1.1}
  if(hitBox(beam(low,source),b.x,b.y,b.z,b.w/2,b.h,b.d/2)>=distance(low,source)-.01)return
  const open=(v:Vec)=>{
    const head={...v,y:v.y+1.66}
    return trace(s,head,source)>=distance(head,source)-.001
  }
  if(open(hide))return walkable(s,p,hide)?{hide,peek:hide,viaPeek:false}:undefined
  // Tall props require a reachable edge. A short two-segment approach
  // around the near corner is allowed, but never pathfind for every prop.
  const peek=at(offset+(playerOffset<0?-1:1)*(width+.85))
  if(!peek||gap(hide,peek)>3||!walkable(s,hide,peek)||!open(peek))return
  const viaPeek=!walkable(s,p,hide)
  if(viaPeek&&(gap(p,peek)+gap(peek,hide)>7||!walkable(s,p,peek)))return
  return {hide,peek,viaPeek}
}

export function findCover(s:State,p:Player,enemy:Player):CoverPlan|undefined{
  const candidates=solids(s,p.x,p.z,6).filter(b=>shelter.has(b.kind)&&b.y<p.y+1&&b.y+b.h>p.y+1.1)
  candidates.sort((a,b)=>gap(p,a)-gap(p,b))
  const source=eye(enemy)
  let best:CoverPlan|undefined,score=Infinity
  for(let k=0;k<Math.min(6,candidates.length);k++){
    const plan=spot(s,p,source,candidates[k])
    if(!plan)continue
    const travel=plan.viaPeek?gap(p,plan.peek)+gap(plan.peek,plan.hide):gap(p,plan.hide)
    const cost=travel+.3*gap(plan.hide,plan.peek)
    if(cost<score){
      best={...plan,contact:enemy.id,until:s.time+1+travel/.95}
      score=cost
      if(score<1)break
    }
  }
  return best
}
