import type {MonsoonLayout} from './monsoonLayout.js'

// Timber exchange: two open timber structures share a four-way road with
// the south lodge and store. The paths below and above use the same solids.
export function buildBhan(a:MonsoonLayout,x=111,z=35){
  function beam(kind:string,u:number,v:number,w:number,d:number,h:number,base=0){
    a.box(kind,x+u,z+v,w,d,h,base)
  }
  const post=(u:number,v:number,height:number)=>beam('poi-post',u,v,.31,.31,height)
  const boards=(u:number,v:number,w:number,d:number,y:number)=>beam('poi-planks',u,v,w,d,.24,y-.24)
  const rail=(u:number,v:number,w:number,d:number,y:number)=>beam('poi-rail',u,v,w,d,.2,y+.86)

  // Three-metre ring. Climb from the northern yard or the open court;
  // a wide passage underneath connects the court directly to the street.
  for(const v of [-22,-10]){
    boards(17,v,22,4,3)
    for(const row of [v-1.75,v+1.75]){
      beam('poi-wood',17,row,22.4,.28,.24,2.52)
      for(const u of [6.25,9.75,17,24.25,27.75])post(u,row,u===17?4.1:6.2)
    }
    rail(17,v===-22?-20.25:-11.75,14.5,.2,3)
    // Open rafters in contrasting timber, not a solid roof.
    for(const u of [8,26]){
      for(const e of [-1.75,1.75])beam('poi-wood',u,v+e,4.8,.28,.25,5.95)
      for(const dx of [-1.75,0,1.75])beam('poi-gold',u+dx,v,.22,5.6,.22,6.2)
    }
  }
  for(const u of [8,26]){
    boards(u,-16,4,8,3)
    rail(u===8?6.25:27.75,-16,.2,15.5,3)
  }
  rail(18.75,-23.75,18,.2,3)
  rail(17,-8.25,21.5,.2,3)
  rail(9.75,-16,.2,8,3)
  for(const v of [-19,-13])rail(24.25,v,.2,2,3)
  for(let n=0;n<12;n++){
    beam('stair',8,-29.75+n*.5,3,.5,(n+1)*.25)
    beam('stair',18.25+n*.5,-16,.5,3,(n+1)*.25)
  }

  // The western lookout is higher and has a shaded cantilever over the
  // timber stacks. Leave a gap in the eastern rail for the long flight.
  boards(-23.5,-13,9,8,5)
  boards(-25,-21,4,8,5)
  for(const u of [-27.5,-19.5])for(const v of [-16.5,-9.5])post(u,v,6.13)
  for(const u of [-26.65,-23.35])for(const v of [-24.5,-18.5])post(u,v,8)
  for(const u of [-26.65,-23.35])rail(u,-21,.18,7,5)
  rail(-25,-24.5,3.3,.18,5)
  rail(-23.5,-9.5,8,.18,5)
  rail(-27.5,-13,.18,7,5)
  beam('poi-cloth',-25,-21.5,5.5,8,.17,8)
  for(let n=0;n<20;n++)beam('stair',-9.25-n*.5,-13,.5,3,(n+1)*.25)
  for(const [u,v] of [[-24,-15],[-14,-22],[13,-10],[24,-21]]){
    for(let i=0;i<3;i++)beam(i%2?'poi-wood':'poi-planks',u,v,4.2-i*.35,1.3,.32,i*.32)
  }

  a.building(x-17,z+16,12,10,-1,'lodge')
  a.building(x+19,z+17,13,10,-1,'store')
  for(const side of [-1,1]){
    for(const u of [10,18,26])post(side*u,26,2.7)
    beam('poi-wood',side*18,26,16.4,.25,.29,2.5)
    beam('poi-planks',side*14,26,7.7,.5,1.16)
    beam('crate',side*27,9,2.4,1.6,1.3)
    a.spawn(x+8*side,z)
  }
  for(const [u,v] of [[8,-15],[13,-16],[16,-22],[26,-14],[21,-9],[17,-27],
    [-26,-12],[-21,-14],[-25,-21],[-14,-19],[-9,-8],[-18,-8],
    [-23,8],[-14,24],[-8,16],[12,9],[25,24],[27,15]])a.loot(x+u,z+v)
  a.vehicle(x+5,z+16)
}
