import {beam,eye,hitBox,solids,trace} from './collision.js'
import {modType} from './items.js'
import type {Player,State,Weapon} from './types.js'

// Shared with the Three.js side-profile artwork. Each point is .01 world units.
export const modelEnds:Record<string,number>={pulse:59,helix:49,forge:64,echo:51,vectora:36,drift:42,flux:38,
  prism:70,relay:71,arc:73,dragon:80,surge:85,zenith:80,frost:61,twin:72,scatter:66,
  aurora:89,onyx:82,ember:48,iris:53,
  storm:73,atlas:57,bolt:25,nova:24,mist:25}

export function wallPose(s:State,p:Player,w:Weapon):1|-1|undefined{
  const end=modelEnds[w.id]
  if(!end||p.motion==='drive'||p.aim==='shoulder')return
  const start=eye(p)
  const boxes=solids(s,start.x,start.z,1.55)
  if(!boxes.length)return
  const extra=w.mods.reduce((n,key)=>{
    const part=modType(key)
    if(part==='suppressor')return .18
    if(['compensator','brake','shroud','choke','duck'].includes(part))return .08
    return n
  },0)
  const reach=.35+end*.01+extra
  const r=.055,cos=Math.cos(p.pitch)
  const to={x:start.x+Math.sin(p.yaw)*cos,y:start.y+Math.sin(p.pitch),z:start.z-Math.cos(p.yaw)*cos}
  const ray=beam(start,to)
  let blocked=false
  for(const b of boxes){
    // Ignore the walking surface below the feet, including stairs.
    if(b.y+b.h<=p.y+.05)continue
    if(hitBox(ray,b.x,b.y-r,b.z,b.w/2+r,b.h+2*r,b.d/2+r)<reach){
      blocked=true
      break
    }
  }
  if(!blocked)return
  // Prefer a low carry for long props. A crouch, a low ceiling or a
  // raised surface changes which side has enough room for the model.
  const room=end*.01+extra+.16
  const preferred=p.stance==='prone'||p.pitch>.25||reach<.9&&p.pitch>-.25?1:-1
  const vertical={...start,y:start.y+preferred*room}
  return trace(s,start,vertical,.06)>=room-.001?preferred:preferred===1?-1:1
}

export const wallPitch=1.525
