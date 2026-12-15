import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door,type Opening} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type YasnayaBuilding=CampHall&Readonly<{
  id:string; finish:'red-brick'|'warm-plaster'; bounds:Bounds; base:number; upper?:number
  roof:CampHallBox; pitch?:Pitch; doors:readonly Door[]
}>
export type YasnayaDistrict=CampHall&Readonly<{
  centre:Point; bounds:Bounds; buildings:readonly YasnayaBuilding[];
  courts:readonly Bounds[]; paving:readonly Bounds[]; clearings:readonly Bounds[]; waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Yasnaya Polyana')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorYasnayaArea=rect(-70,45,70,149)
export const exteriorYasnayaFocus=at(-31,100)

// Original plans on the existing Erangel south bench. The older street
// photographs show long, brick apartment rows next to smaller houses,
// not surveyed dimensions or a reliable contemporary floor plan.
function buildDistrict():YasnayaDistrict{
  const apartments=(():YasnayaBuilding=>{
    const g=builder(),l=-63.3,r=-35,n=87,s=107
    const base=g.foundation(l,r,n,s),upper=base+3.31,cap=upper+3.16,slab=.245
    g.approach('north',n,-52,2.78,base)
    g.approach('south',s,-52,2.50,base)
    g.approach('east',r,101.7,2.65,base)
    // Break the upper slab around the central flight. It arrives north
    // of the well; the rear corridor on the ground floor stays connected.
    const left=-42.8,right=-39.65,top=92,foot=100.6
    for(const [x,X,z,Z] of [[l,left,n,s],[right,r,n,s],[left,right,n,top],[left,right,foot,s]])
      g.solid('floor',x,X,z,Z,upper-slab,upper)
    g.run(left,right,top,foot,base,upper,'-z')
    for(const x of [left-.08,right+.08])g.face('z',x,top,foot,upper,upper+.95,[],'rail',.16)
    g.face('x',foot+.08,left-.16,right+.16,upper,upper+.95,[],'rail',.16)

    for(const floor of [base,upper]){
      const high=floor===base?upper-slab:cap-slab
      const north:Opening[]=[[-60.25,2.13,1.05],[-56.54,1.87,1.05],
        [-52,2.78,floor===base?0:1.02],[-47.51,2.11,1.05],[-43.41,2.13,1.05],[-38.93,2.52,1.05]]
      const south:Opening[]=[[-60.56,2.24,1.09],[-56.35,2.20,1.09],
        [-52,2.50,floor===base?0:1.09],[-47.6,2.31,1.09],[-43.31,2.40,1.09],[-38.75,2.42,1.09]]
      g.face('x',n+.12,l,r,floor,high,north)
      g.face('x',s-.12,l,r,floor,high,south)
      g.face('z',l+.12,n+.24,s-.24,floor,high,[[90.25,1.88,1.09],[98.5,2.11,1.09],[103.24,2.38,1.09]])
      g.face('z',r-.12,n+.24,s-.24,floor,high,[[91.52,2.22,1.12],[96.97,2.26,1.12],[101.7,2.65]])
      g.face('z',-57.65,n+.24,s-.24,floor,high,[[92.37,2.42],[102.3,2.42]],'partition',.18)
      g.face('x',97.14,l+.24,-57.74,floor,high,[],'partition',.18)
      g.face('z',-45.3,n+.24,s-.24,floor,high,[[91.24,2.55],[101.7,2.65]],'partition',.18)
    }
    g.solid('sill',-61.9,-59.18,104.21,106.30,base,base+.78)
    g.solid('sill',-61.9,-59.18,87.51,89.76,upper,upper+.72)
    g.solid('sill',-38.15,-35.27,87.28,89.07,upper,upper+.69)

    // Upper gallery overlooks the court, without lowering headroom over
    // the matching ground entrance below it. Rails are physical stops.
    g.solid('floor',r,-32.65,98.61,104.75,upper-slab,upper)
    for(const z of [98.69,104.67]){
      g.face('x',z,r,-32.65,upper,upper+.96,[],'rail',.16)
      g.solid('column',-33.01,-32.76,z-.125,z+.125,ground(-32.885,z)-.06,upper-slab)
    }
    g.face('z',-32.73,98.77,104.59,upper,upper+.96,[],'rail',.16)
    const roof=g.solid('roof',l-.25,r+.25,n-.29,s+.29,cap-slab,cap)!
    for(const z of [n-.15,s+.15])g.face('x',z,l-.15,r+.15,cap,cap+.32,[],'sill',.14)
    for(const x of [l-.08,r+.08])g.face('z',x,n-.08,s+.08,cap,cap+.32,[],'sill',.14)
    g.solid('sill',-40.41,-37.58,90.46,92.61,cap,cap+.39) // Utility cap, not a third storey.
    const {floors,walls,stairs,doors}=g
    return {id:'brick-apartments',finish:'red-brick',walls,floors,stairs,doors,
      bounds:rect(l,r,n,s),base,upper,roof,entry:doors[0].entry}
  })()

  const cottage=(():YasnayaBuilding=>{
    const g=builder(),l=-26.2,r=-9.4,n=127,s=140.1
    const base=g.foundation(l,r,n,s),cap=base+2.94,high=cap-.223
    g.approach('north',n,-17.9,2.54,base)
    g.approach('south',s,-17.9,2.42,base)
    g.face('x',n+.12,l,r,base,high,[[-23.15,2.11,1.04],[-17.9,2.54],[-12.46,2.19,1.13]])
    g.face('x',s-.12,l,r,base,high,[[-22.79,2.43,1.08],[-17.9,2.42],[-12.77,2.24,1.14]])
    g.face('z',l+.12,n+.24,s-.24,base,high,[[130.04,2.28,1.08],[136.52,2.35,1.12]])
    g.face('z',r-.12,n+.24,s-.24,base,high,[[130.46,2.40,1.12],[136.86,2.11,1.08]])
    g.face('x',132.65,l+.24,r-.24,base,high,[[-17.9,2.46]],'partition',.18)
    g.solid('sill',l+.59,l+2.88,137.48,139.58,base,base+.71)
    g.solid('sill',r-2.15,r-.52,127.43,129.36,base,base+.81)
    g.solid('roof',-20.25,-15.55,125.64,n-.33,base+2.52,base+2.72)
    for(const x of [-20.12,-15.69])
      g.solid('column',x-.12,x+.12,125.68,125.92,ground(x,125.8)-.07,base+2.52)
    const roof=g.solid('roof',l-.36,r+.37,n-.33,s+.34,high,cap)!
    const {floors,walls,stairs,doors}=g
    return {id:'plaster-cottage',finish:'warm-plaster',walls,floors,stairs,doors,
      bounds:rect(l,r,n,s),base,roof,pitch:{h:1.79,a:3.68,c:0},entry:doors[0].entry}
  })()

  const buildings=[apartments,cottage],walls=buildings.flatMap(b=>b.walls)
  // Paired low planting edges; keep the courtyard open on both ends.
  function edging(axis:'x'|'z',line:number,a:number,b:number,height:number){
    const location=(u:number)=>axis==='x'?ground(u,line):ground(line,u)
    const bottom=Math.min(location(a),location(b))-.13,top=Math.max(location(a),location(b))+height
    const p=axis==='x'?rect(a,b,line-.13,line+.13):rect(line-.13,line+.13,a,b)
    walls.push({...p,y:(top+bottom)*.5,h:top-bottom,kind:'rail'})
  }
  edging('x',112.15,-30.7,-25.33,.61)
  edging('z',-30.57,112.28,119.5,.58)
  edging('x',119.63,-30.44,-25.37,.54)
  edging('x',120.45,-7.4,-1.31,.57)
  edging('z',-1.44,115.47,120.32,.63)

  const courts=[rect(-31.6,-1.10,105.4,125.7)]
  const paving=[
    rect(-56.1,-48.67,73.2,87.05),rect(-49.9,-24.6,79.5,83.9),
    rect(-28.10,-22.6,82.6,104.5),rect(-36.05,-21.8,98.8,104.62),
    rect(-55.4,-49.7,106.8,112.5),rect(-52.5,-25.9,109.1,112.47),
    rect(-21.53,-14.36,119.22,127.10),rect(-21.13,-14.77,139.9,145.6),...courts,
  ]
  const clearings=[...paving,rect(-65.15,-31.9,84.7,108.7),rect(-27.35,-8.26,125.1,141.48)]
  const waypoints=[at(-51,76),at(-35,82),at(-25,84),at(-25,102),at(-18,105),at(-17.9,117),at(-17.9,123.68)]
  return {centre,bounds:exteriorYasnayaArea,buildings,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls,floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let district:YasnayaDistrict|undefined
export function exteriorYasnaya():YasnayaDistrict{return district??=buildDistrict()}
export function exteriorYasnayaArrival(){
  const {entry,buildings}=exteriorYasnaya(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorYasnayaRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorYasnaya().buildings.find(r=>r.roof===b)
  if(!building?.pitch)return
  const {h,a,c}=building.pitch,w=b.w/2,d=b.d/2
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
