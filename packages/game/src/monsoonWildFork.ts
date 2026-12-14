import type {MonsoonLayout} from './monsoonLayout.js'

/** Two long roofs north of the bend between Khao and Mongnai in the PC map. */
export const wildFork=[{id:'north-fork',x:152,z:-270,y:6.1,halfX:14,halfZ:9.5,fromX:152,fromZ:-252}] as const
export function buildWildFork(a:MonsoonLayout){
  const [{x,z}]=wildFork
  a.building(x-6.7,z-2,10.4,8.6,1,'lodge')
  a.building(x+6.1,z+1.6,10.3,7.8,-1,'lodge')
  // A small open lean-to is visible between the roofs, not a third village block.
  for(const u of [-1,1])for(const v of [-1,1])
    a.box('poi-post',x+u*1.25,z+6+v*.94,.17,.17,2.35)
  a.box('poi-thatch',x,z+6,3.1,2.6,.24,2.35)
  a.loot(x,z+6)
}

/** U-shaped group south of the transverse road, west of the quarry approaches. */
export const wildQuarryWest=[{id:'quarry-west-hamlet',x:93,z:108,y:7,halfX:13,halfZ:12,fromX:93,fromZ:90}] as const
export function buildWildQuarryWest(a:MonsoonLayout){
  const [{x,z}]=wildQuarryWest
  a.building(x-7.7,z-1.1,7.5,11,1,'lodge')
  a.building(x+7.4,z-1.1,7.7,11,1,'lodge')
  a.building(x,z+7.8,7.5,6,-1,'store')
  a.box('fence',x-10.8,z+8,4.1,.19,.87)
  a.box('fence',x+10.8,z+8,4.1,.19,.87)
}
