import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

export type PrisonPavilion=CampHall&Readonly<{
  id:'rec-pavilion';finish:'warm-gray-aggregate';base:number;bounds:Bounds
  roof:CampHallBox;doors:readonly Door[]
}>
export type PrisonSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly PrisonPavilion[]
  activity:Bounds;benches:readonly CampHallBox[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Prison')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorPrisonArea=rect(126,182,67,112)
export const exteriorPrisonFocus=at(153,85)

// Original outdoor recreation on a natural dry terrace. No barriers or
// facility layout are inferred from the landmark name or the ridge nearby.
function buildSite():PrisonSite{
  const pavilion=(():PrisonPavilion=>{
    const g=builder(),l=131,r=155,n=73,s=88
    const base=g.foundation(l,r,n,s),cap=base+3.58,ceil=cap-.23
    g.approach('south',s,143,3.68,base)
    g.approach('north',n,143,3.21,base)
    g.approach('east',r,81,3.31,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [134.85,3.05,1.18,2.79],[138.89,2.11,1.22,2.78],[143,3.21,0,2.82],
      [147.24,2.23,1.21,2.78],[151.07,3.20,1.15,2.76],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [134.79,3.24,1.21,2.76],[138.75,2.11,1.18,2.80],[143,3.68,0,2.81],
      [147.15,2.35,1.20,2.78],[151.26,3.17,1.18,2.78],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [76.27,2.81,1.19,2.79],[81.21,2.92,1.21,2.78],[85.12,2.56,1.20,2.77],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [76.39,2.62,1.18,2.78],[81,3.31,0,2.83],[85.34,2.59,1.22,2.76],
    ])
    g.face('z',136.91,n+.24,s-.24,base,ceil,[[77.18,2.56],[83.92,2.66]],'partition',.18)
    g.solid('sill',131.58,135.07,74.18,76.21,base,base+.59)
    g.solid('sill',131.49,135.02,84.55,87.42,base,base+.56)
    g.solid('sill',150.49,154.43,84.14,86.14,base,base+.61)
    const roof=g.solid('roof',l-.31,r+.34,n-.29,s+.31,ceil,cap)!
    for(const z of [n-.158,s+.172])g.face('x',z,l-.16,r+.17,cap,cap+.26,[],'sill',.14)
    for(const x of [l-.090,r+.100])g.face('z',x,n-.088,s+.102,cap,cap+.26,[],'sill',.14)
    return {id:'rec-pavilion',finish:'warm-gray-aggregate',base,bounds:rect(l,r,n,s),roof,
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const props=builder(),benches:CampHallBox[]=[]
  function bench(x:number,z:number,w:number,d:number){
    const [l,r,n,s]=[x-w/2,x+w/2,z-d/2,z+d/2]
    const crest=Math.max(...[l,x,r].flatMap(a=>[n,z,s].map(b=>ground(a,b))))
    const seat=crest+.50
    benches.push(props.solid('sill',l,r,n,s,seat-.08,seat)!)
    const support=(a:number,b:number,c:number,e:number)=>{
      const low=Math.min(ground(a,c),ground(b,c),ground(a,e),ground(b,e))-.07
      benches.push(props.solid('column',a,b,c,e,low,seat-.08)!)
    }
    if(w>d)for(const a of [l+.27,r-.49])support(a,a+.22,n+.06,s-.06)
    else for(const b of [n+.27,s-.49])support(l+.095,r-.095,b,b+.22)
  }
  bench(178.12,95.84,.57,2.49)
  bench(159.02,107.42,2.68,.58)
  const activity=rect(153.10,175.80,92.20,104.40)
  const courts=[activity,rect(139.48,148.11,92.40,98.53)]
  const paving=[...courts,rect(140.18,145.82,68.79,73.11),rect(140.22,145.87,87.91,100.08),
    rect(154.79,160.04,78.42,83.58),rect(157.89,160.12,81.85,95.45),
    rect(146.06,154.41,96.18,100.15)]
  const clearings=[...paving,rect(129.87,156.41,71.89,89.32),
    rect(177.26,179.01,93.97,97.57),rect(157.15,160.89,106.57,108.35)]
  const waypoints=[[143,99],[143,69],[158.7,69],[158.7,81],[143,81],[143,92.9],
    [153.5,96.2],[171.3,101.5],[163,103],[143,99]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorPrisonArea,buildings:[pavilion],activity,benches,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...pavilion.walls,...props.walls],floors:pavilion.floors,stairs:pavilion.stairs}
}

let site:PrisonSite|undefined
export function exteriorPrison():PrisonSite{return site??=buildSite()}
export function exteriorPrisonArrival(){
  const {entry,buildings}=exteriorPrison(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
