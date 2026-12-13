import {windowOpening,type Box} from '@rift/game'

// Decorative trim extends beyond the structural wall. Share dimensions
// between the mesh builder and avatar placement, not gameplay collision.
export const overhang=.085
const cache=new WeakMap<Box,Box[]>()
export function windowTrim(sill:Box){
  const cached=cache.get(sill)
  if(cached)return cached
  const {x,y,z,w,d,h}=sill,side=w<d
  const aperture=windowOpening(sill)
  const trim=[
    {...sill,y:y+h-.024-.069/2,w:w+2*overhang,d:d+2*overhang,h:.069},
    ...[-1,1].map(dir=>({...sill,x:x+(side?0:dir*w/2),y:y+h-.005,z:z+(side?dir*d/2:0),
      w:side?.34:.078,h:aperture,d:side?.078:.34}))
  ]
  cache.set(sill,trim)
  return trim
}
