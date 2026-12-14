import type {MonsoonLayout} from './monsoonLayout.js'

// Above the eastern road bend, south of the coastal salt works. Keep the
// clearing small so the woodland still surrounds the long rear windows.
export const wildEast=[
  {id:'quarry-east-ridge',x:311,z:101,y:9.5,halfX:15,halfZ:12,fromX:280,fromZ:98}
] as const

export function buildWildEast(a:MonsoonLayout){
  const [{x,z}]=wildEast
  // The uphill path enters from the west between two staggered front doors.
  a.building(x-3,z-6,13,8,1,'lodge')
  a.building(x+6,z+6.5,10,8,-1,'lodge')

  // A loggia at the uphill end of the lane, open toward the courtyard.
  // Its benches sit against the outer rails, leaving the centre passable.
  for(const u of [6.1,12.9])for(const v of [-9.1,-3.1])
    a.box('poi-post',x+u,z+v,.23,.23,3.2)
  a.box('poi-thatch',x+9.5,z-6.1,8,7.2,.26,3.2)
  a.box('poi-rail',x+9.5,z-9.1,6.8,.14,.15,.94)
  a.box('poi-rail',x+12.9,z-6.1,.14,6,.15,.94)
  a.box('poi-wood',x+9.5,z-8.55,5.8,.64,.46)
  a.box('poi-wood',x+12.35,z-5.9,.64,4.5,.46)
  a.loot(x+9.5,z-6.1)

  // An exposed shoulder on the downslope, not a wall across the approach.
  a.box('poi-rock',x-10,z+7.4,4.1,3.1,1.65)
  a.box('poi-rock',x-7.6,z+8.6,2.1,2.1,.8)
}
