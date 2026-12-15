import {exteriorCampHall} from './exteriorCampHall.js'
import type {ExplorerState} from './explorer.js'

type Hall=ReturnType<typeof exteriorCampHall>
type Stair=Hall['stairs'][number]
type Footprint={x:number;z:number;w:number;d:number}
const radius=.30,body=1.82,epsilon=1e-6
const inside=(p:Footprint,x:number,z:number,r=0)=>
  Math.abs(p.x-x)<=p.w*.5+r&&Math.abs(p.z-z)<=p.d*.5+r

// Keep the full-resolution shell out of every other island and regular match.
let cached: {hall:Hall;bounds:Footprint}|undefined
function nearby(map:ExplorerState['map'],x:number,z:number){
  if(map!=='sanhok')return
  if(!cached){
    const hall=exteriorCampHall()
    let l=Infinity,r=-Infinity,n=Infinity,s=-Infinity
    for(const b of [...hall.floors,...hall.walls,...hall.stairs]){
      l=Math.min(l,b.x-b.w*.5);r=Math.max(r,b.x+b.w*.5)
      n=Math.min(n,b.z-b.d*.5);s=Math.max(s,b.z+b.d*.5)
    }
    cached={hall,bounds:{x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}}
  }
  if(inside(cached.bounds,x,z,1))return cached.hall
}

// Resolve the continuous walking plane between the first and last treads.
// The upper flight starts at its own level and cannot block the storey below.
function ramp(b:Stair,x:number,z:number){
  const along=b.up==='x'||b.up==='-x'?(x-b.x)/b.w:(z-b.z)/b.d
  const t=b.up[0]==='-'?.5-along:.5+along
  return b.low+Math.max(0,Math.min(1,t))*(b.high-b.low)
}

function room(hall:Hall,x:number,z:number,feet:number,step:number){
  let top=-Infinity,rim=-Infinity,ceiling=Infinity
  for(const boxes of [hall.floors,hall.walls])for(const b of boxes){
    if(!inside(b,x,z,radius))continue
    const hi=b.y+b.h*.5,lo=b.y-b.h*.5
    if(hi<=feet+step+epsilon){
      if(boxes===hall.walls||inside(b,x,z))top=Math.max(top,hi)
      else rim=Math.max(rim,hi)
    }else ceiling=Math.min(ceiling,lo)
  }
  for(const b of hall.stairs){
    if(!inside(b,x,z,radius))continue
    const hi=ramp(b,x,z)
    if(hi<=feet+step+epsilon){
      if(inside(b,x,z))top=Math.max(top,hi)
      else rim=Math.max(rim,hi)
    }else ceiling=Math.min(ceiling,b.low)
  }
  // Keep a toe on a ledge until the footprint clears it. At stair joints
  // follow the central ramp instead of the lip of the adjacent landing.
  if(rim>top+step)top=rim
  // Standing on a raised floor must leave headroom too, not just enough
  // space for the eye at the previous elevation.
  if(ceiling<Math.max(feet,top)+body-epsilon)return
  return {top,ceiling}
}

// A survey flight can finish inside a slab or a partition. Move to the
// lowest clear support above the overlap, never through the building to
// the ground. A camera already clear of solids continues falling normally.
export function settleBuilding(s:ExplorerState,eye:number,step:number){
  const hall=nearby(s.map,s.x,s.z)
  if(!hall)return
  const feet=s.y-eye
  const space=room(hall,s.x,s.z,feet,step)
  if(space){
    s.y=Math.max(s.y,space.top+eye)
    return
  }
  const heights:number[]=[]
  for(const b of [...hall.floors,...hall.walls])
    if(inside(b,s.x,s.z,radius))heights.push(b.y+b.h*.5)
  for(const b of hall.stairs)
    if(inside(b,s.x,s.z,radius))heights.push(ramp(b,s.x,s.z))
  for(const y of heights.sort((a,b)=>a-b)){
    if(y<feet)continue
    const support=room(hall,s.x,s.z,y,step)
    if(support){s.y=Math.max(y,support.top)+eye;return}
  }
}

// Retest axes separately so a diagonal input slides along the wall.
export function walkBuilding(s:ExplorerState,x:number,z:number,eye:number,step:number){
  const hall=nearby(s.map,x,z)
  if(!hall)return
  const feet=s.y-eye
  let space=room(hall,x,z,feet,step)
  if(!space){
    const alongX=room(hall,x,s.z,feet,step)
    if(alongX){z=s.z;space=alongX}
    else{
      x=s.x
      space=room(hall,x,z,feet,step)
      if(!space){z=s.z;space=room(hall,x,z,feet,step)}
    }
  }
  return {x,z,floor:(space?.top??-Infinity)+eye,ceiling:(space?.ceiling??Infinity)-body+eye}
}
