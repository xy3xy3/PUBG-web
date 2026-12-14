import type {Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'
import {tube} from './geometry.js'

const ivory=0xe7d3ac,teak=0x77442e,jade=0x28665d,brass=0xe8ac53

// The same four solids support both walkable floors and the decorative
// surfaces. Bake all trim into the district batches, not per-pavilion meshes.
export function resortPart(b:Box,{walls,trim,fittings,lamps}:DistrictBatch){
  const {x,y,z,w,h,d,kind}=b,top=y+h
  if(kind==='resortPost'){
    trim.box(teak,x,y+h/2,z,w,h,d)
    walls.box(ivory,x,y+.29,z,w+.08,.58,d+.08)
    for(const j of [y+.58,top-.38,top-.12])
      fittings.box(brass,x,j,z,w+.035,.07,d+.035)
    trim.box(jade,x,top-.11,z,w+.12,.22,d+.12)
  }else if(kind==='resortWall'){
    walls.box(ivory,x,y+h/2,z,w,h,d)
    trim.box(jade,x,top-.07,z,w+.05,.14,d+.05)
    const across=w>d,span=across?w:d
    const bays=Math.ceil(span/4)
    for(let i=0;i<=bays;i++){
      const u=(span-.4)*(i/bays-.5)
      const cx=x+(across?u:0),cz=z+(across?0:u)
      trim.box(teak,cx,y+h/2,cz,.51,h,.51)
      fittings.box(brass,cx,top-.16,cz,.53,.076,.53)
    }
  }else if(kind==='resortEave'){
    trim.box(teak,x,y+h/2,z,w,h,d)
    const boards=Math.ceil(d/.33)
    for(let i=0;i<boards;i++)
      trim.box(i%2?0xbd8454:0xac754a,x,top-.011,z-d/2+d/boards*(i+.5),w,.03,d/boards-.013)
    // A suspended row of warm lanterns marks the lobby even from the road.
    for(const u of [-13,-6,0,6,13]){
      fittings.box(teak,x+u,y-.14,z,.055,.28,.055)
      lamps.part(tube,0xffbd67,x+u,y-.42,z,.35,.38,.35)
      for(const k of [.23,.61])fittings.box(brass,x+u,y-k,z,.39,.045,.39)
    }
  }else if(kind==='resortBasin'){
    walls.box(ivory,x,y+h/2,z,w,h,d)
    trim.box(jade,x,top-.03,z,w+.032,.06,d+.032)
    trim.box(0x409a99,x,top+.004,z,w-.46,.01,d-.46)
    // Low floating rosettes distinguish the pools from roofs in the air.
    for(const side of [-1,1]){
      const cx=x+side*w*.23,cz=z+side*d*.23
      for(let i=0;i<6;i++){
        const t=i*Math.PI/3
        fittings.part(tube,0x83a657,cx+Math.sin(t)*.38,top+.024,cz+Math.cos(t)*.38,.61,.026,.61)
        fittings.box(0xffd1bf,cx+Math.sin(t)*.14,top+.062,cz+Math.cos(t)*.14,.15,.07,.26,-.19,t)
      }
      fittings.part(tube,brass,cx,top+.08,cz,.18,.09,.18)
    }
  }
}
