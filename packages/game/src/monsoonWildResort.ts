import type {MonsoonLayout} from './monsoonLayout.js'

// Unnamed group inside the road loop east of Paradise on the 2018 PC chart.
// Shifted east of the larger local resort pad. The short path joins its road.
export const wildResort=[
  {id:'resort-east-court',x:228,z:-166,y:6.5,halfX:14,halfZ:11,fromX:228,fromZ:-140}
] as const

export function buildWildResort(a:MonsoonLayout){
  const [{x,z}]=wildResort
  // Two staggered pairs share an open cross-lane. The broken corners of
  // the courtyard wall leave a straight walk from the verge to every door.
  a.building(x-7.2,z-6,9.2,7.5,1,'lodge')
  a.building(x+7.7,z-5.4,8,7,1,'store')
  a.building(x-6.7,z+5.4,7.8,6.4,-1,'store')
  a.building(x+7.2,z+5.8,9,6.6,-1,'lodge')
  for(const side of [-1,1]){
    a.box('poi-concrete',x+side*8,z+10.5,10,.26,1.22)
    a.box('poi-concrete',x+side*2.5,z+10.5,1,.26,.72)
    a.box('poi-concrete',x+side*13,z+7.5,.26,6,1.22)
  }
}
