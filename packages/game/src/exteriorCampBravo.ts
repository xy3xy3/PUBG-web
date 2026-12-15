import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door,type Opening} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

export type CampBravoBuilding=CampHall&Readonly<{
  id:string; finish:'rose-concrete'|'ash-concrete'|'weathered-concrete'
  bounds:Bounds; base:number; upper?:number; roof:CampHallBox; doors:readonly Door[]
}>
export type CampBravoSite=CampHall&Readonly<{
  centre:Point; bounds:Bounds; buildings:readonly CampBravoBuilding[]
  paving:readonly Bounds[]; clearings:readonly Bounds[]; waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Camp Bravo')!
const centre={x:marker.east,z:marker.south}
const {at,rect,builder}=campBuilder(centre)
export const exteriorCampBravoArea=rect(41,94,-22,56)
export const exteriorCampBravoFocus=at(73,10)

// An original hillside compound. Individual plinths step with the existing
// grade; no grading of the island or modifications to the approach roads.
function buildSite():CampBravoSite{
  function block(id:string,finish:CampBravoBuilding['finish'],l:number,r:number,n:number,s:number,height:number){
    const g=builder(),base=g.foundation(l,r,n,s),cap=base+height,ceil=cap-.24
    const roof=g.solid('roof',l-.25,r+.25,n-.25,s+.25,ceil,cap)!
    for(const z of [n-.12,s+.12])g.face('x',z,l-.2,r+.2,cap,cap+.27,[],'sill',.16)
    for(const x of [l-.12,r+.12])g.face('z',x,n-.04,s+.04,cap,cap+.27,[],'sill',.16)
    function exterior(floor:number,top:number,north:Opening[],south:Opening[],west:Opening[],east:Opening[]){
      g.face('x',n+.12,l,r,floor,top,north)
      g.face('x',s-.12,l,r,floor,top,south)
      g.face('z',l+.12,n+.24,s-.24,floor,top,west)
      g.face('z',r-.12,n+.24,s-.24,floor,top,east)
    }
    function finishBlock(upper?:number):CampBravoBuilding{
      return {id,finish,bounds:rect(l,r,n,s),base,upper,roof,entry:g.doors[0].entry,
        doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
    }
    return {...g,base,ceil,exterior,finishBlock}
  }

  const gallery=(()=>{
    const g=block('north-gallery','rose-concrete',64,87,-15,0,6.63)
    const {base,ceil}=g,upper=base+3.36
    g.approach('south',0,73,3.4,base)
    g.approach('north',-15,73,2.8,base)
    for(const floor of [base,upper]){
      const top=floor===base?upper-.24:ceil
      g.exterior(floor,top,
        [[67.5,2.62,1.14],[73,2.8,floor===base?0:1.12],[78.45,1.65,1.37],[84.3,2.2,1.18]],
        [[67.6,2.36,1.07],[73,3.4],[79.72,2.64,1.03],[84.15,2.16,1.03]],
        [[-11.5,2.66,1.12],[-5.47,2.45,1.11]],
        [[-10.78,1.25,1.64],[-8.42,1.25,1.64],[-4.06,2.07,1.18]])
      g.face('z',76.8,-14.76,-.24,floor,top,[[-12.68,2.74],[-2.17,2.65]],'partition',.18)
      g.face('x',-7.18,64.24,70.14,floor,top,[[68.14,2.20]],'partition',.18)
    }
    // Open stair well, with routes around both ends. The landing extends
    // outside over the south steps, leaving the lower entrance unobstructed.
    for(const [l,r,n,s] of [[64,79.4,-15,0],[82.6,87,-15,0],[79.4,82.6,-15,-11],[79.4,82.6,-4,0],[68,78,0,2.42]])
      g.solid('floor',l,r,n,s,upper-.24,upper)
    g.run(79.4,82.6,-11,-4,base,upper,'-z')
    for(const x of [79.32,82.68])g.face('z',x,-11,-4,upper,upper+.96,[],'rail',.16)
    g.face('x',-3.92,79.24,82.76,upper,upper+.96,[],'rail',.16)
    for(const x of [68.16,77.84]){
      g.solid('column',x-.14,x+.14,1.83,2.11,base-1.66,upper-.24)
      g.face('z',x,0,2.26,upper,upper+.96,[],'rail',.16)
    }
    g.face('x',2.34,68.08,77.92,upper,upper+.96,[],'rail',.16)
    return g.finishBlock(upper)
  })()

  const workshop=(()=>{
    const g=block('east-workshop','ash-concrete',78,89,8,28,3.64)
    const {base,ceil}=g
    g.exterior(base,ceil,[[80.74,1.52,1.62],[86.7,1.52,1.62]],[[83.3,4.13,1.08]],
      [[11.45,2.64,1.12],[16.36,2.77,1.12],[23,3.68]],
      [[12.43,1.24,1.67],[14.78,1.24,1.67],[17.13,1.24,1.67],[23,2.9]])
    g.approach('west',78,23,3.68,base)
    g.approach('east',89,23,2.9,base)
    g.face('x',19.05,78.24,88.76,base,ceil,[[81.46,2.76]],'partition',.18)
    g.solid('sill',86.66,88.46,9.24,16.86,base,base+.85)
    return g.finishBlock()
  })()

  const store=(()=>{
    const g=block('west-store','weathered-concrete',46,58,7,24,3.10)
    const {base,ceil}=g
    g.exterior(base,ceil,[[49.12,1.41,1.57],[51.94,1.41,1.57],[54.76,1.41,1.57]],
      [[50.26,3.35,1.08],[55.36,2.15,1.26]],
      [[10,2.11,1.32],[15,2.62],[19.88,2.8,1.12]],[[9.84,2.77,1.07],[15,3.11],[21.03,2.38,1.05]])
    g.approach('east',58,15,3.11,base)
    g.approach('west',46,15,2.62,base)
    g.face('x',18.36,50.86,57.76,base,ceil,[],'partition',.18)
    g.solid('sill',46.59,53.57,7.63,9,base,base+.77)
    return g.finishBlock()
  })()

  const office=(()=>{
    const g=block('south-office','ash-concrete',68,82,39,50,3.23)
    const {base,ceil}=g
    g.exterior(base,ceil,[[71.2,2.44,1.01],[75,2.44,1.01],[78.8,2.44,1.01]],
      [[72.42,2.61,1.13],[79.62,1.54,1.52]],
      [[41.11,1.49,1.23],[44.5,2.64],[48,1.28,1.28]],[[44.5,2.64],[47.8,1.51,1.31]])
    g.approach('west',68,44.5,2.64,base)
    g.approach('east',82,44.5,2.64,base)
    g.face('z',76.91,39.24,49.76,base,ceil,[[44.5,2.76]],'partition',.18)
    g.solid('sill',69.47,73.68,47.88,49.32,base,base+.68)
    return g.finishBlock()
  })()

  const buildings=[gallery,workshop,store,office]
  const paving=[rect(57,69,26,55),rect(60,78,9,32),rect(66,80,0,10),rect(57,61,11,20),
    rect(68,77,-21,-15),rect(41.6,46,12,18),rect(88,93,19,28),rect(81,89,40,49)]
  const clearings=[...paving,rect(62,89,-17,3),rect(76,90,6,30),rect(44,60,5,26),rect(66,84,37,52)]
  const waypoints=[[59,45],[64,31],[68,23],[73,10],[73,-7],[73,-20]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorCampBravoArea,buildings,paving,clearings,waypoints,entry:waypoints[0],
    walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:CampBravoSite|undefined
export function exteriorCampBravo():CampBravoSite{return site??=buildSite()}
export function exteriorCampBravoArrival(){
  // Let a single forward press take the walker through the main door.
  // The aerial option still focuses on the centre of the courtyard.
  const {entry,buildings}=exteriorCampBravo(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
