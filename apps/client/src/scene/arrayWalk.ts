import type {Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'

// Keep all walkable surfaces and the opaque parapets at their collision
// extents. Painted edge strips are baked into the existing district meshes.
export function arrayWalk(b:Box,batch:DistrictBatch) {
  const {x,y,z,w,h,d,kind}=b
  const {trim,walls,lamps}=batch
  const steel=0x2a424a, signal=0xd36127, concrete=0x9ba59f, white=0xefe0bd
  if(kind==='stair'){
    walls.box(concrete,x,y+h/2,z,w,h,d)
    for(const side of [-1,1])trim.box(signal,x,y+h+.004,z+side*(d/2-.17),w,.008,.13)
  }else if(kind==='post'){
    walls.box(concrete,x,y+h/2,z,w,h,d)
    for(const k of [1,1.35])trim.box(signal,x,y+k,z,w+.01,.16,d+.01)
  }else if(kind==='gantry'){
    trim.box(steel,x,y+.1,z,w,.2,d)
    walls.box(concrete,x,y+h-.05,z,w,.1,d)
    for(const side of [-1,1]){
      trim.box(signal,x,y+h+.004,z+side*(d/2-.17),w,.008,.13)
      lamps.box(white,x,y-.008,z+side*(d/2-.16),1.9,.016,.13)
    }
  }else if(kind==='rail'){
    trim.box(steel,x,y+h/2,z,w,h,d)
    trim.box(signal,x,y+h-.05,z,w,.11,d+.02)
    for(const side of [-1,1]){
      trim.box(white,x+side*(w/2-.18),y+h/2,z,.13,h-.12,d+.017)
      lamps.box(white,x+side*(w/2-.18),y+h+.02,z,.2,.04,d)
    }
  }
}
