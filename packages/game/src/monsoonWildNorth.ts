import type {MonsoonLayout} from './monsoonLayout.js'

export const wildNorth=[
  {id:'north-inlet',x:-294,z:-207,y:3.4,halfX:11,halfZ:17,fromX:-294,fromZ:-168.5}
] as const

/** A coastal hamlet beyond the northwest bend. The lane opens west to a
 * short fishing jetty, separate from the traffic through the main town. */
export function buildWildNorth(a:MonsoonLayout){
  const [{x,z,y}]=wildNorth
  a.building(x+5.5,z-10,8,8,1,'lodge')
  a.building(x-5.5,z-10,8,7,1,'lodge')
  a.building(x+5.5,z+10,8,7,-1,'store')
  a.loot(x+6,z-4)
  a.loot(x-6,z-4)
  a.loot(x+6,z+4)

  // Floors share the dry pad's datum. Piles continue below the sloping
  // seabed; the open-sided shelter does not put any loot underwater.
  const post=(u:number,v:number,top:number)=>
    a.part('poi-post',x+u,-8.2,z+v,.22,top+8.2,.22)
  a.part('poi-planks',x-12.5,y-.22,z,13,.22,3.2)
  a.part('poi-planks',x-22,y-.22,z,6,.22,6.4)
  for(const side of [-1,1]){
    for(const u of [-7,-11,-15,-18.7])post(u,side*1.5,y+.94)
    a.part('poi-rail',x-12.85,y+.76,z+side*1.5,11.7,.1,.13)
    for(const u of [-19.45,-24.55])post(u,side*2.7,y+2.85)
    a.part('poi-wood',x-22,y+2.63,z+side*2.7,5.7,.22,.24)
  }
  for(let i=0;i<5;i++)
    a.part('poi-thatch',x-22,y+2.85+i*.235,z,6.9,.235,7.1-i*1.4)
  a.part('crate',x-23,y,z+1.85,1.45,.9,1.25)
}
