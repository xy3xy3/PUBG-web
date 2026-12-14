import type {Building} from '@rift/game'

// The same opening pattern repeats on each storey. Read the actual sills so
// industrial bays, townhouses and cottages don't share a painted light spot.
// Coordinates are relative to the room centre, with +Z toward its entrance.
export function roomLight(b:Building){
  let centre=0,front=0,side=0,rear=0
  const feet=Array.from({length:b.levels},()=>[] as number[][])
  for(const p of b.parts){
    const x=p.x-b.x,z=(p.z-b.z)*b.front
    if(p.kind==='sill'){
      if(p.w<p.d)side=p.d*.5
      else if(z<0)rear=p.w*.5
      else {centre=Math.abs(x);front=p.w*.5}
    }else if(p.kind==='lockers'||p.kind==='desk'||p.kind==='counter'||
      p.kind==='bunk'||p.kind==='cargo'||p.kind==='crate'){
      const level=Math.round((p.y-b.y)/b.h)
      if(Math.abs(p.y-b.y-level*b.h)>.05)continue
      // Signed centimetre-scale local coordinates and half-extents. Each
      // contact costs four bytes, and only floor materials carry them.
      feet[level]?.push([Math.round(x*8),Math.round(z*8),Math.round(p.w*16),Math.round(p.d*16)])
    }
  }
  const openings=[b.front*Math.round(centre*8),Math.round(front*16),Math.round(side*16),Math.round(rear*16)]
  return {openings,feet}
}

export const contactCount=4
const feet=Array.from({length:contactCount},(_,i)=>i)
export const contactInputs=feet.map(i=>'attribute vec4 foot'+i+';').join('\n')
export const contactVaryings=feet.map(i=>'flat varying vec4 vFoot'+i+';').join('\n')
export const contactVertex=feet.map(i=>'vFoot'+i+'=foot'+i+'*vec4(.125,.125,.03125,.03125);').join('\n')
export const contactFragment=feet.map(i=>'gap=min(gap,footGap(vRoom.xy,vFoot'+i+'));').join('\n')

// Return squared distance to the nearest edge. Fade a narrow contact and
// a broader penumbra together without adding a shadow quad over the floor.
export const contactFunction=`
  float footGap(vec2 p,vec4 footprint){
    vec2 q=max(abs(p-footprint.xy)-footprint.zw,vec2(0.));
    return dot(q,q)+step(footprint.z,0.);
  }
`
