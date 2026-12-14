import type {MonsoonLayout} from './monsoonLayout.js'
import {sanhokSites} from './sanhok.js'

// Lotus Springs: the hotel frames two open-air baths north of the through
// road. The quieter guest cottages step down towards the southern trail.
export function buildParadise(a:MonsoonLayout){
  const {x,z}=sanhokSites.find(p=>p.kind==='resort')!
  const wall=(u:number,v:number,w:number,d:number,h=1.22,elev=0)=>
    a.box('resortWall',x+u,z+v,w,d,h,elev)
  const tree=(u:number,v:number,h:number)=>a.box('pine',x+u,z+v,.58,.58,h,-.45)

  // The upper promenade is level with all three second floors. Either wing's
  // inward window opens onto it; the porch below stays open end to end.
  a.building(x,z-34,24,12,1,'lodge',3)
  a.box('resortEave',x,z-25,36,5.7,.34,3.16)
  for(const side of [-1,1]){
    const wing=x+side*25
    a.building(wing,z-25,14,14,1,'lodge',2)
    for(const u of [3,9.5,16])a.box('resortPost',x+side*u,z-22.8,.48,.48,3.16)
    a.box('resortPost',x+side*16,z-27.2,.48,.48,3.16)
    wall(side*10,-22.38,14,.36,.83,3.5)
    a.loot(x+side*6,z-25)

    // Divided gardens leave the central entrance and both side approaches
    // unobstructed. The shallow reflecting pools are raised stone furniture.
    a.box('resortBasin',x+side*9.5,z-14.5,7,9,.42)
    wall(side*10,-6.4,11,.46,1.02)
    wall(side*31,-6.4,14,.46,1.64)
    wall(side*38,-13,.46,13.65,1.64)
    tree(side*18,-12,10)
    tree(side*33,-11,8)
    a.loot(x+side*14,z-8)
    a.loot(wing,z-13)
    a.spawn(x+side*8,z)
  }

  // Weathered granite on the outside of each palm garden. The larger
  // west stone sits back from its tree; neither crosses the wing doors.
  a.box('rock',x-33,z-14.6,3.4,2.2,1.82,-.42)
  a.box('rock',x+29.5,z-10.7,2.4,1.9,1.27,-.35)

  // Staggered annexes and a recessed spa court. The east parking bay is
  // deliberately outside both the through lane and the cottage doorways.
  a.building(x-32,z+17,12,12,-1,'lodge')
  a.building(x-15,z+12,12,9,1,'store')
  a.building(x-16,z+29,13,12,-1,'lodge',2)
  a.building(x+18,z+21,16,13,-1,'lodge',2)
  a.building(x+35,z+12,10,10,-1,'lodge')
  a.box('resortBasin',x+16,z+34,12,5,.42)
  wall(8,34,.46,11)
  wall(17,39,18,.46)
  wall(-29,27,11,.46)
  wall(-6,23,.46,17)
  tree(-28,31,9)
  tree(-24,9,8)
  tree(27,30,10)
  tree(33,23,8)
  a.loot(x-21,z+20)
  a.loot(x+23,z+31)
  a.vehicle(x+6,z+16)
}
