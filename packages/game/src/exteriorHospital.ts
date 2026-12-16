import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

export type HospitalBuilding=CampHall&Readonly<{
  id:'ridge-main'|'side-wing';finish:'warm-gray-main'|'pale-wing'
  base:number;upper?:number;bounds:Bounds;roof:CampHallBox;doors:readonly Door[]
}>
export type HospitalConnector=CampHall&Readonly<{bounds:Bounds;roof:CampHallBox}>
export type HospitalSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly HospitalBuilding[];connector:HospitalConnector
  edging:readonly CampHallBox[];courts:readonly Bounds[];paving:readonly Bounds[]
  clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Hospital')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorHospitalArea=rect(-150,-68,-130,-67)
export const exteriorHospitalFocus=at(-110,-101)

// Original hillside architecture; preserve the distant geographic marker,
// landscape and road. The passage connects two real floor levels in our map.
function buildSite():HospitalSite{
  const main=(():HospitalBuilding=>{
    const g=builder(),l=-143,r=-105,n=-113,s=-89
    const base=g.foundation(l,r,n,s),upper=base+3.45,cap=upper+3.34,slab=.26
    g.approach('north',n,-126,4.64,base)
    g.approach('south',s,-121,4.16,base)
    const left=-139,right=-135.90,head=-108,foot=-99.20
    for(const [x,X,z,Z] of [[l,left,n,s],[right,r,n,s],[left,right,n,head],[left,right,foot,s]])
      g.solid('floor',x,X,z,Z,upper-slab,upper)
    g.run(left,right,head,foot,base,upper,'-z')
    for(const x of [left-.08,right+.08])
      g.face('z',x,head,foot,upper,upper+.98,[],'rail',.16)
    g.face('x',foot+.08,left-.16,right+.16,upper,upper+.98,[],'rail',.16)

    for(const y of [base,upper]){
      const low=y===base,top=low?upper-slab:cap-slab
      const front:Opening[]=[[-138.80,3.56,1.11],[-133.1,3.24,1.10],
        [-126,low?4.64:3.44,low?0:1.08,2.65],[-118.01,3.75,1.10],[-111.19,3.63,1.08]]
      const rear:Opening[]=[[-138.30,3.48,1.12],[-132.50,3.35,1.14],
        [-126.43,3.37,1.10],[-121,low?4.16:3.65,low?0:1.04,2.61],
        [-115.30,3.57,1.07],[-109.43,3.00,1.07]]
      g.face('x',n+.12,l,r,y,top,front)
      g.face('x',s-.12,l,r,y,top,rear)
      g.face('z',l+.12,n+.24,s-.24,y,top,[
        [-108.36,3.65,1.12],[-101.73,3.48,1.13],[-93.86,3.73,1.12],
      ])
      g.face('z',r-.12,n+.24,s-.24,y,top,[
        [-109.04,3.22,1.15],[-100.2,low?3.84:3.35,low?0:1.10,2.63],[-92.62,3.65,1.13],
      ])
      g.face('x',-105.83,-132.05,r-.24,y,top,[[-126,4.13],[-115.42,3.02]],'partition',.18)
      g.face('x',-94.38,l+.24,r-.24,y,top,[[-133.14,3.10],[-121,4.10],[-109.35,3.18]],'partition',.18)
    }
    g.solid('sill',-142.30,-139.87,-97.68,-95.19,base,base+.73)
    g.solid('sill',-110.04,-105.79,-105.22,-103.38,base,base+.63)
    g.solid('sill',-127.76,-124.41,-111.92,-110.10,upper,upper+.68)
    g.solid('sill',-142.27,-139.34,-91.76,-89.54,upper,upper+.73)

    // A shallow canopy shelters the main approach; columns are outside
    // its walking strip and the suspended roof shares physical boundaries.
    const canopy=-118.70,soffit=base+2.98
    g.solid('roof',-132.80,-119.18,canopy,n,soffit,soffit+.18)
    for(const x of [-132.37,-119.59]){
      const z=canopy+.37
      g.solid('column',x-.15,x+.15,z-.15,z+.15,ground(x,z)-.10,soffit)
    }
    const roof=g.solid('roof',l-.29,r+.29,n-.29,s+.29,cap-slab,cap)!
    for(const z of [n-.149,s+.149])g.face('x',z,l-.15,r+.15,cap,cap+.28,[],'sill',.14)
    for(const x of [l-.08,r+.08])g.face('z',x,n-.079,s+.079,cap,cap+.28,[],'sill',.14)
    g.solid('sill',-134.75,-131.18,-107.16,-104.93,cap,cap+.38)
    return {id:'ridge-main',finish:'warm-gray-main',base,upper,bounds:rect(l,r,n,s),roof,doors:g.doors,
      entry:g.doors[0].entry,stairs:g.stairs,floors:g.floors,walls:g.walls}
  })()

  // The low link meets the underside of the wing's original overhang.
  // Keep that datum independent of the new upper-storey roof.
  const linkHeight=3.54
  const wing=(():HospitalBuilding=>{
    const g=builder(),l=-99,r=-77,n=-110,s=-94
    const base=g.foundation(l,r,n,s),ceil=base+linkHeight,upper=ceil+.22,cap=upper+3.34
    g.approach('north',n,-87,3.06,base)
    g.approach('south',s,-87,2.82,base)
    g.face('x',n+.12,l,r,base,ceil,[[-95.25,2.91,1.25],[-87,3.06],[-81.22,3.30,1.23]])
    g.face('x',s-.12,l,r,base,ceil,[[-94.70,3.11,1.24],[-87,2.82],[-80.75,3.39,1.24]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-106.23,2.64,1.20],[-100.2,3.72,0,2.72],[-96.07,2.40,1.29],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-106.01,3.01,1.17],[-100.08,3.34,1.26],[-95.85,2.11,1.29]])
    g.face('z',-91.22,n+.24,s-.24,base,ceil,[[-106.27,2.37],[-100.2,3.55]],'partition',.19)
    g.solid('sill',-97.77,-94.43,-109.23,-107.49,base,base+.67)
    g.solid('sill',-81.98,-77.59,-98.91,-96.71,base,base+.61)
    // Convert the old cap to a continuous floor around the stairwell.
    // The flight is east of the through-hall and opens onto a north landing.
    const left=-85.2,right=-82.8,head=-107.15,foot=-97.9
    for(const [x,X,z,Z] of [[l-.28,left,n-.26,s+.27],[right,r+.29,n-.26,s+.27],
      [left,right,n-.26,head],[left,right,foot,s+.27]])
      g.solid('floor',x,X,z,Z,ceil,upper)
    g.run(left,right,head,foot,base,upper,'-z')
    for(const x of [left-.08,right+.08])
      g.face('z',x,head,foot,upper,upper+.98,[],'rail',.16)
    g.face('x',foot+.08,left-.16,right+.16,upper,upper+.98,[],'rail',.16)

    const top=cap-.22
    g.face('x',n+.12,l,r,upper,top,[[-95.25,2.91,1.15],[-87,3.06,1.15],[-81.22,3.30,1.15]])
    g.face('x',s-.12,l,r,upper,top,[[-94.70,3.11,1.15],[-87,2.82,1.15],[-80.75,3.39,1.15]])
    // No upper exit onto the link roof: keep a solid bay over its doorway.
    g.face('z',l+.12,n+.24,s-.24,upper,top,[[-106.23,2.64,1.20],[-96.07,2.40,1.29]])
    g.face('z',r-.12,n+.24,s-.24,upper,top,[[-106.01,3.01,1.17],[-100.08,3.34,1.26]])
    g.face('z',-91.22,-106.8,s-.24,upper,top,[[-100.2,3.55]],'partition',.19)
    const roof=g.solid('roof',l-.28,r+.29,n-.26,s+.27,top,cap)!
    for(const z of [n-.133,s+.133])g.face('x',z,l-.15,r+.15,cap,cap+.27,[],'sill',.14)
    for(const x of [l-.08,r+.08])g.face('z',x,n-.063,s+.063,cap,cap+.27,[],'sill',.14)
    return {id:'side-wing',finish:'pale-wing',base,upper,bounds:rect(l,r,n,s),roof,doors:g.doors,
      entry:g.doors[0].entry,stairs:g.stairs,floors:g.floors,walls:g.walls}
  })()

  const connector=(():HospitalConnector=>{
    const g=builder(),l=-105,r=-99,n=-102.85,s=-97.15
    const top=wing.base+linkHeight,slab=.19
    g.run(l,r,n+.43,s-.43,wing.base,main.base,'-x')
    for(const z of [n+.28,s-.28]){
      const lo=Math.min(ground(l,z),ground(r,z),ground((l+r)/2,z))-.13
      g.face('x',z,l,r,lo,top-slab,[],'wall',.24)
    }
    const roof=g.solid('roof',l,r,n,s,top-slab,top)!
    return {bounds:rect(l,r,n,s),roof,walls:g.walls,stairs:g.stairs,floors:g.floors,entry:at(-102,-100.2)}
  })()

  const buildings=[main,wing],borders=builder(),edging:CampHallBox[]=[]
  for(const [l,r,z] of [[-138.51,-131.18,-74.21],[-130.82,-126.34,-74.21],[-115.32,-110.51,-74.21],[-108.91,-102.25,-74.21]]){
    const a=ground(l,z),b=ground(r,z)
    edging.push(borders.solid('rail',l,r,z-.13,z+.13,Math.min(a,b)-.09,Math.max(a,b)+.60)!)
  }
  const courts=[rect(-138.9,-100.15,-86.25,-71.85),rect(-100.23,-81.11,-90.1,-81.1)]
  const paving=[...courts,rect(-129.82,-122.22,-128.27,-112.88),rect(-124.71,-117.27,-89.1,-78.7),
    rect(-90.04,-83.92,-116.04,-109.81),rect(-90.39,-83.81,-94.18,-85.24),
    rect(-141.28,-126.18,-87.11,-77.62),rect(-105.23,-98.72,-102.88,-97.12)]
  const clearings=[...paving,rect(-144.52,-103.88,-119.53,-87.86),rect(-100.27,-75.99,-111.33,-92.92)]
  const waypoints=[[-126,-127],[-126,-105.15],[-126,-100.2],[-87,-100.2],[-87,-90.55],
    [-102.5,-82.9],[-121,-81],[-121,-100.2],[-126,-100.2],[-126,-127]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorHospitalArea,buildings,connector,edging,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...buildings.flatMap(b=>b.walls),...connector.walls,...borders.walls],
    floors:[...buildings.flatMap(b=>b.floors),...connector.floors],
    stairs:[...buildings.flatMap(b=>b.stairs),...connector.stairs]}
}

let site:HospitalSite|undefined
export function exteriorHospital():HospitalSite{return site??=buildSite()}
export function exteriorHospitalArrival(){
  const {entry,buildings}=exteriorHospital(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
