import type {MonsoonLayout} from './monsoonLayout.js'

// A timber drying loft crowns the north end of the village. The stairs
// meet the open gables; the cross street continues under the floor.
function dryingLoft(a:MonsoonLayout,z:number){
  const run=6,half=10,rise=3
  a.box('poi-planks',0,z,2*half,7,.25,rise-.25)
  for(const side of [-1,1]){
    for(let i=0;i<12;i++){
      const x=side*(half+run-(i+.5)*.5)
      a.box('stair',x,z,.5,2.8,(i+1)*.25)
    }
    const edge=z+side*3.2
    for(const x of [-9.5,-4.8,4.8,9.5])
      a.box('poi-post',x,edge,.3,.3,6.1)
    a.box('poi-rail',0,edge,20,.17,.18,rise+.94)
    a.box('poi-wood',0,edge,20.6,.26,.26,rise-.5)
    a.box('poi-wood',0,edge,20.6,.26,.26,5.84)
    // The stacks are off the stair line, leaving an unobstructed ridge walk.
    a.box('crate',side*5.8,z+side*2,2.3,1.25,1.12,rise)
    a.box('crate',side*7,z-side*1.6,2.4,1.4,1.18)
    a.loot(side*5,z-side*1.6)
  }
  // Wide shade, tapered thatch and a contrasting glazed ridge cap.
  a.box('poi-awning',0,z,21.5,8.6,.2,6.1)
  for(let i=0;i<7;i++)a.box('poi-thatch',0,z,21.1,7.6-i,.21,6.3+i*.21)
  a.box('poi-tile',0,z,21.5,.62,.22,7.77)
}

export function buildNorth(a:MonsoonLayout,siteName:string):boolean{
  if(siteName!=='Star Falls')return false
  const z=-254
  // Opposing shopfronts and staggered lodges make two unequal blocks.
  // The southeast pair face an inner lane instead of the through road.
  a.building(-24,z-12,12,11, 1,'store',2)
  a.building(-10,z-12, 9,10, 1,'lodge')
  a.building(  9,z-14,10,10, 1,'store')
  a.building( 24,z-11,13,11, 1,'lodge',2)
  a.building(-24,z+12,11,10,-1,'lodge')
  a.building(-11,z+16,10, 9,-1,'lodge',2)
  a.building( 15,z+13,11,11, 1,'store')
  a.building( 14,z+27,11, 8,-1,'lodge')
  dryingLoft(a,z-28)

  // Two open drying racks beside the south yard. Keep a full-width
  // passage between their counters and the back row of houses.
  for(const x of [-19,-11]){
    for(const u of [-2.6,2.6])for(const v of [25,29])
      a.box('poi-post',x+u,z+v,.18,.18,2.7)
    a.box(x===-19?'poi-cloth':'poi-awning',x,z+27,6.1,4.7,.16,2.7)
    a.box('poi-planks',x,z+28.4,4.9,.92,.85)
    a.loot(x,z+26.4)
  }
  a.spawn(-8,z)
  a.spawn(8,z)
  a.vehicle(5,z+16)
  return true
}
