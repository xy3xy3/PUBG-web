import type {MonsoonLayout} from './monsoonLayout.js'
import {buildWildFarm,wildFarm} from './monsoonWildFarm.js'
import {buildWildEast,wildEast} from './monsoonWildEast.js'
import {buildWildNorth,wildNorth} from './monsoonWildNorth.js'
import {buildWildSouth,wildSouth} from './monsoonWildSouth.js'
import {buildWildRiver,wildRiver} from './monsoonWildRiver.js'
import {buildWildResort,wildResort} from './monsoonWildResort.js'
import {buildWildFork,buildWildQuarryWest,wildFork,wildQuarryWest} from './monsoonWildFork.js'

/** Unnamed compounds are geometry and ordinary loot, not zone or squad destinations. */
export type WildCompound=Readonly<{
  id:string; x:number; z:number; y:number
  halfX:number; halfZ:number; fromX:number; fromZ:number
}>
export const wildCompounds:readonly WildCompound[]=[...wildEast,...wildNorth,...wildSouth,...wildRiver,...wildResort,...wildFork,...wildQuarryWest,...wildFarm]
const smooth=(t:number)=>t*t*(3-2*t)
const feather=12

export function gradeMonsoonWild(x:number,z:number,y:number,road:number){
  if(road<=3)return y
  for(const p of wildCompounds){
    const dx=Math.max(0,Math.abs(x-p.x)-p.halfX), dz=Math.max(0,Math.abs(z-p.z)-p.halfZ)
    if(dx>=feather||dz>=feather)continue
    const outside=Math.hypot(dx,dz)
    if(outside>=feather)continue
    const verge=Math.min(1,(road-3)/3)
    if(outside===0&&verge===1)y=p.y
    else y+=(p.y-y)*smooth(1-outside/feather)*smooth(verge)
  }
  return y
}
export function insideMonsoonWild(x:number,z:number){
  // Keep the footpaths clear as well as the yards. A rerouted road must
  // not leave a pine or boulder between the new verge and the gate.
  return monsoonWildSurface(x,z)>0||wildCompounds.some(p=>Math.abs(x-p.x)<p.halfX+2&&Math.abs(z-p.z)<p.halfZ+2)
}
/** Narrow worn approaches and irregular grassy edges, shared by both client passes. */
export function monsoonWildSurface(x:number,z:number){
  let mask=0
  for(const p of wildCompounds){
    if(x<Math.min(p.x-p.halfX,p.fromX-3)||x>Math.max(p.x+p.halfX,p.fromX+3)||
       z<Math.min(p.z-p.halfZ,p.fromZ-3)||z>Math.max(p.z+p.halfZ,p.fromZ+3))continue
    const dx=p.x-p.fromX,dz=p.z-p.fromZ,len=dx*dx+dz*dz
    const u=x-p.fromX,v=z-p.fromZ
    const t=len?Math.min(1,Math.max(0,(u*dx+v*dz)/len)):0
    const path=Math.hypot(u-t*dx,v-t*dz)
    const lane=Math.max(0,1-path/2.45)
    const margin=Math.min(p.halfX-Math.abs(x-p.x),p.halfZ-Math.abs(z-p.z))
    const yard=Math.max(0,Math.min(1,(margin-1.85)/3.3))
    mask=Math.max(mask,lane,yard*.84)
  }
  return smooth(mask)
}
export function buildMonsoonWild(a:MonsoonLayout){
  buildWildNorth(a)
  buildWildEast(a)
  buildWildSouth(a)
  buildWildRiver(a)
  buildWildResort(a)
  buildWildFork(a)
  buildWildQuarryWest(a)
  buildWildFarm(a)
}
