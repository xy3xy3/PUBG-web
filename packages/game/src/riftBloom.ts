import type {State,Player,Input,Projectile,Vec} from './types.js'
import {beam,eye,height,hitBox,hitCar,trace} from './collision.js'
import {distance,effect} from './events.js'
import {setSlot} from './inventory.js'

// A fantasy spell, not a gun round. A tier counts segments of a glowing path.
// All three use the same animation clock and stop at the first solid.
const beat=.3, stride=10
type Score=(s:State,p:Player,points:number,owner:string,item:string)=>void
const center=(p:Player)=>({x:p.x,y:p.y+height(p)*.57,z:p.z})
function openSpan(s:State,a:Vec,b:Vec,pad=0){
  let span=trace(s,a,b,pad)
  const line=beam(a,b)
  for(const c of s.cars)span=Math.min(span,hitCar(line,c))
  return span
}

function blossom(s:State,at:Vec,owner:string,echo:boolean,score:Score){
  // Flat bands of game points. Both rings respect walls and use the ordinary
  // immunity, team and elimination logic; neither edits map geometry.
  const radius=echo?1.22:3.7
  effect(s,echo?'orbEcho':'orbBloom',owner,at,{item:'orb',value:radius})
  for(const p of s.players){
    if(!p.alive||p.motion==='plane'||p.car)continue
    const loc=center(p),d=distance(at,loc)
    if(d>radius||openSpan(s,at,loc)<d-.0001)continue
    score(s,p,echo?20:d<1.8?90:42,owner,'orb')
  }
}

export function castBloom(s:State,p:Player,i:Input,predicted:boolean,score:Score){
  const slot=p.slot,w=p.slots[slot]
  if(w?.id!=='orb'||(slot!==1&&slot!==2)||!i.fire||p.trigger||p.cooldown>0||
    p.task||p.sprint||!p.alive||p.down||p.launched||p.car||p.motion!=='ground')return
  const start=eye(p),sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  const tiers=w.mode==='near'?1:w.mode==='far'?3:2
  setSlot(p,0)
  p.slots[slot]=null
  delete p.holsteredSlot
  p.protection=0
  if(predicted)return
  const h=Math.cos(p.pitch)
  s.projectiles.push({...start,kind:'orb',owner:p.id,time:beat*tiers,
    vx:sin*h,vy:Math.sin(p.pitch),vz:-cos*h,travel:0})
  // A second, small rune appears behind the avatar. If that spot is occupied
  // by scenery, the rune stays on this side rather than spawning inside it.
  const here=center(p)
  const back={x:p.x-sin*1.6,y:here.y,z:p.z+cos*1.6}
  const reach=Math.max(0,openSpan(s,here,back,.04)-.015)
  blossom(s,{x:p.x-sin*reach,y:here.y,z:p.z+cos*reach},p.id,true,score)
}

export function advanceBloom(s:State,q:Projectile,dt:number,score:Score){
  const step=Math.min(q.time,dt)*stride/beat
  const along=(t:number)=>({x:q.x+q.vx*t,y:q.y+q.vy*t,z:q.z+q.vz*t})
  const end=along(step)
  let free=openSpan(s,q,end,.07)
  const line=beam(q,end)
  for(const p of s.players){
    if(p.id===q.owner||!p.alive||p.car||p.motion==='plane')continue
    free=Math.min(free,hitBox(line,p.x,p.y,p.z,.38,height(p),.38))
  }
  const blocked=free<step-.00001
  const travel=blocked?Math.max(0,free-.02):step
  Object.assign(q,along(travel))
  q.travel=(q.travel??0)+travel
  q.time-=dt
  if(!blocked&&q.time>.00001)return true
  blossom(s,q,q.owner,false,score)
  return false
}
