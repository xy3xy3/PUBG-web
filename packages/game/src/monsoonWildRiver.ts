import type {MonsoonLayout} from './monsoonLayout.js'

// Unlabelled west-bank foothill, southeast of Ha Tinh. Keep the east
// shoulder above the river and the west approach clear between the homes.
export const wildRiver=[
  {id:'river-steps',x:-154,z:-112,y:10.5,halfX:14,halfZ:12,fromX:-171,fromZ:-112}
] as const

export function buildWildRiver(a:MonsoonLayout){
  const [{x,z}]=wildRiver
  // Two short, staggered stoops face an open lane down to the bank.
  for(const front of [-1,1]){
    const u=x-front*4,v=z-front*7
    a.building(u,v,front===1?12:10,7,front,front===1?'lodge':'store')
    a.box('poi-planks',u,v+front*3.87,2.8,.48,.22)
    a.box('poi-timber',u,v+front*4.16,3.1,.18,.11)
  }
  // A small fish-drying rack on the river side and cut timber uphill.
  for(const side of [-1,1])a.box('poi-post',x+9+side*1.65,z-7,.16,.48,1.18)
  a.box('poi-planks',x+9,z-7,3.8,1.2,.12,1.18)
  a.box('poi-timber',x-9,z+6,4.6,1.6,.56)
  a.box('poi-timber',x-9.3,z+6,3.9,1,.38,.56)
  a.loot(x+9,z-5)
  a.loot(x-9,z+4)
}
