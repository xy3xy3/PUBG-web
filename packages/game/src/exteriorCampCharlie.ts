import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

export type CampCharlieBuilding=CampHall&Readonly<{
  id:string; finish:'mist-concrete'|'chalk-concrete'; bounds:Bounds; base:number; upper?:number
  roof:CampHallBox; doors:readonly Door[]
}>
export type CampCharlieSite=CampHall&Readonly<{
  centre:Point; bounds:Bounds; buildings:readonly CampCharlieBuilding[]
  courts:readonly Bounds[]; paving:readonly Bounds[]; clearings:readonly Bounds[]; waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Camp Charlie')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorCampCharlieArea=rect(-79,-29,-84,-44)
export const exteriorCampCharlieFocus=at(-61,-63)

// Two offset pads fit the existing grade. These are original concrete
// shells, not a claimed floor plan for any edition of Sanhok.
function buildSite():CampCharlieSite{
  const ridge=(():CampCharlieBuilding=>{
    const g=builder(),l=-73.75,r=-57.65,n=-56.40,s=-48.25
    const base=g.foundation(l,r,n,s),upper=base+3.17,cap=upper+3.24,slab=.24
    g.approach('north',n,-70.90,2.65,base)
    g.approach('south',s,-70.90,2.55,base)
    g.approach('east',r,-51.40,2.80,base)
    const left=-67.15,right=-60.30,back=-55.75,front=-52.94
    for(const [x,X,z,Z] of [[l,left,n,s],[right,r,n,s],[left,right,n,back],[left,right,front,s]])
      g.solid('floor',x,X,z,Z,upper-slab,upper)
    g.run(left,right,back,front,base,upper,'-x')
    for(const z of [back-.08,front+.08])g.face('x',z,left,right,upper,upper+.91,[],'rail',.16)
    g.face('z',right+.08,back-.16,front+.16,upper,upper+.91,[],'rail',.16)

    for(const floor of [base,upper]){
      const top=(floor===base?upper:cap)-slab
      g.face('x',n+.12,l,r,floor,top,[
        [-70.90,2.65,floor===base?0:1.06],[-66.38,1.97,1.16],[-62.44,1.78,1.31],[-59.73,1.38,1.31],
      ])
      g.face('x',s-.12,l,r,floor,top,[
        [-70.90,2.55,floor===base?0:1.07],[-66.42,2.21,1.11],[-62.66,2.26,1.13],[-59.59,1.81,1.18],
      ])
      g.face('z',l+.12,n+.24,s-.24,floor,top,[[-54.21,1.94,1.07],[-50.31,1.88,1.14]])
      g.face('z',r-.12,n+.24,s-.24,floor,top,[[-54.51,1.63,1.34],[-51.40,2.8]])
      g.face('z',-69.38,n+.24,s-.24,floor,top,[[-54.08,1.93],[-51.40,2.40]],'partition',.18)
      g.solid('sill',-64.52,-60.13,-49.47,-48.59,floor,floor+.71)
    }
    // Small exterior deck overlooks the lower courtyard, without a false
    // third floor or a collision plane across the lower doorway.
    g.solid('floor',r,-55.07,-53.52,-49.14,upper-slab,upper)
    for(const z of [-53.44,-49.22]){
      g.face('x',z,r,-55.07,upper,upper+.96,[],'rail',.16)
      g.solid('column',-55.41,-55.16,z-.125,z+.125,ground(-55.285,z)-.085,upper-slab)
    }
    g.face('z',-55.15,-53.36,-49.3,upper,upper+.96,[],'rail',.16)
    const roof=g.solid('roof',l-.30,r+.25,n-.26,s+.27,cap-slab,cap)!
    g.face('x',n-.13,l-.08,r+.08,cap,cap+.34,[],'sill',.16)
    g.face('z',l-.08,n-.05,s-.13,cap,cap+.31,[],'sill',.16)
    g.solid('sill',-61.35,-58.39,-54.15,-51.83,cap,cap+.44)
    const {floors,walls,stairs,doors}=g
    return {id:'ridge-workroom',finish:'mist-concrete',bounds:rect(l,r,n,s),
      base,upper,roof,entry:doors[0].entry,walls,floors,stairs,doors}
  })()

  const stores=(():CampCharlieBuilding=>{
    const g=builder(),l=-47.5,r=-35.95,n=-76.15,s=-68.9
    const base=g.foundation(l,r,n,s),cap=base+3.10,ceil=cap-.21
    g.face('x',n+.12,l,r,base,ceil,[[-45.03,1.38,1.57],[-41.83,2.56,1.08],[-38.49,1.38,1.57]])
    g.face('x',s-.12,l,r,base,ceil,[[-44.61,2.87,1.08],[-39.13,2.85,1.17]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-72.55,2.74]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-72.55,2.61]])
    g.face('z',-41.18,n+.24,-70.18,base,ceil,[[-72.55,2.38]],'partition',.18)
    g.solid('sill',-46.94,-43.53,-70.88,-69.35,base,base+.64)
    g.solid('sill',-39.12,-36.38,-75.70,-74.66,base,base+.77)
    g.approach('west',l,-72.55,2.74,base)
    g.approach('east',r,-72.55,2.61,base)
    const roof=g.solid('roof',l-.24,r+.31,n-.24,s+.31,ceil,cap)!
    g.face('x',s+.13,l-.12,r+.19,cap,cap+.26,[],'sill',.14)
    const {floors,walls,stairs,doors}=g
    return {id:'lower-stores',finish:'chalk-concrete',bounds:rect(l,r,n,s),
      base,roof,entry:doors[0].entry,walls,floors,stairs,doors}
  })()

  const buildings=[ridge,stores]
  const courts=[rect(-64.3,-46.55,-67.08,-59.08)]
  const paving=[
    rect(-75.3,-67.4,-81.5,-56.1),rect(-68.1,-52.2,-80.3,-74.6),
    rect(-55.6,-51.05,-76.65,-64.92),rect(-54.8,-47.45,-74.85,-70.4),
    rect(-36.1,-29.1,-74.9,-70.2),rect(-59.2,-54.1,-54.8,-48.75),...courts,
  ]
  const clearings=[...paving,rect(-75.2,-54.4,-57.2,-46.7),rect(-48.5,-34.9,-77.15,-67.6)]
  const waypoints=[[-71,-78],[-63.5,-78],[-55,-78],[-53.6,-72.55],[-53.6,-64.1],[-62,-63.9],[-70.9,-62]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorCampCharlieArea,buildings,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:CampCharlieSite|undefined
export function exteriorCampCharlie():CampCharlieSite{return site??=buildSite()}
export function exteriorCampCharlieArrival(){
  const {entry,buildings}=exteriorCampCharlie(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
