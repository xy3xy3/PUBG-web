import type {MonsoonLayout} from './monsoonLayout.js'

// Two stops along the bend north of the mill. The western yard has room
// for two neighbours; the hillside bend has one cottage and a drying shed.
export const wildSouth=[
  {id:'plank-yard',x:-162,z:235,y:7.75,halfX:11,halfZ:9,fromX:-162,fromZ:219},
  {id:'reed-shed',x:-131,z:252,y:5.5,halfX:8,halfZ:7,fromX:-131,fromZ:219+12*28/33}
] as const

export function buildWildSouth(a:MonsoonLayout){
  const [court,bend]=wildSouth
  // Stagger the front doors. Break the board fence at the drive and leave
  // a narrow walking lane all the way between the two cottages.
  for(const side of [-1,1]){
    const x=court.x+side*5.5
    a.building(x,court.z+(side<0?2:3),8.5,7,-1,side<0?'lodge':'store')
    for(let i=0;i<3;i++){
      const u=court.x+side*(3.5+2.6*i)
      a.box(i===1?'poi-wood':'poi-planks',u,court.z-7,2.6,.19,1.25+i*.11)
    }
    for(const u of [2.2,10])a.box('poi-post',court.x+side*u,court.z-7,.24,.3,1.65)
  }
  a.box('crate',court.x+9,court.z-4,1.2,1.3,.95)
  a.loot(court.x+7.45,court.z-4)

  // Low split rails and a roofed rack on short stilts. Supplies sit on
  // dry ground beside the rack, never under its raised platform.
  const {x,z}=bend
  a.building(x-4.1,z+1.5,7.2,7,-1,'lodge')
  for(const u of [2.5,6.9])for(const v of [-.6,3.6])
    a.box('poi-post',x+u,z+v,.21,.21,3.15)
  a.box('poi-planks',x+4.7,z+1.5,4.8,4.6,.18,.32)
  a.box('stair',x+4.7,z-1.1,3,.6,.25)
  a.box('poi-thatch',x+4.7,z+1.5,5.5,5.4,.23,3.15)
  for(const u of [-7,-4.5,-2])a.box('poi-post',x+u,z-5.9,.2,.2,1.13)
  for(const h of [.38,.85])a.box('poi-rail',x-4.5,z-5.9,5,.15,.13,h)
  a.box('poi-rock',x+6.5,z-4,1.75,1.5,1)
  a.loot(x+4.7,z-3)
}
