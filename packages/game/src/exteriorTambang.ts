import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type TambangBuilding=CampHall&Readonly<{
  id:'brown-timber-house'|'gray-hill-cottage';finish:'smoked-timber'|'stone-plaster'
  base:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type TambangSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly TambangBuilding[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[]
  waypoints:readonly Point[];vista:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Tambang')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorTambangArea=rect(75,114,-37,8)
export const exteriorTambangFocus=at(89.25,-13.55)
const entry=at(92,3)

// This little bluff neighborhood sits on the native dry hillside above the
// old spur. Courts and paths are wear on the existing grade, never new roads.
function buildSite():TambangSite{
  const timber=(():TambangBuilding=>{
    const g=builder(),l=83,r=96,n=-14,s=-4
    const plinth=g.foundation(l,r,n,s),base=plinth+.23,cap=base+2.99,ceil=cap-.17
    g.solid('floor',l,r,n,s,plinth,base)
    const dl=89.05,dr=95.63,end=-2.53,board=.21,door=92,width=2.58,rampHalf=(width+.57)/2
    g.solid('floor',dl,dr,s,end,base-board,base)
    for(const x of [89.37,95.31]){
      const z=-2.76
      g.solid('column',x-.125,x+.125,z-.116,z+.116,ground(x,z)-.085,base-board)
      g.solid('column',x-.125,x+.125,z-.116,z+.116,base,base+2.48)
    }
    const toe=.67,landing=Math.min(ground(door-rampHalf,toe),ground(door,toe),ground(door+rampHalf,toe))+.025
    g.run(door-rampHalf,door+rampHalf,end,toe,landing,base,'-z')
    g.doors.push({side:'south',entry:at(door,toe+.82),inside:at(door,s-1.13),width})
    g.approach('north',n,87.9,2.40,base)
    g.face('x',s-.12,l,r,base,ceil,[[86.28,1.92,1.03,2.38],[92,2.58,0,2.46]])
    g.face('x',n+.12,l,r,base,ceil,[[87.9,2.40,0,2.48],[93.76,1.93,1.10,2.40]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-11.55,1.78,1.03,2.41],[-6.85,2.05,1.13,2.35]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-11.62,1.81,1.11,2.40],[-6.93,2.08,1.10,2.37]])
    g.face('z',89.35,n+.24,s-.24,base,ceil,[[-8.86,3.06,0,2.46]],'partition',.18)
    g.solid('sill',83.31,85.66,-13.38,-11.70,base,base+.58)
    g.solid('sill',93.81,95.61,-7.66,-5.85,base,base+.64)
    g.solid('roof',dl-.15,dr+.16,s,-2.28,base+2.48,base+2.63)
    const roof=g.solid('roof',l-.34,r+.40,n-.38,s+.38,ceil,cap)!
    return {id:'brown-timber-house',finish:'smoked-timber',base,bounds:rect(l,r,n,s),roof,pitch:{h:1.43,a:4.47,c:0},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const cottage=(():TambangBuilding=>{
    const g=builder(),l=81,r=92.50,n=-32.70,s=-21.00
    const base=g.foundation(l,r,n,s),cap=base+2.72,ceil=cap-.17
    g.approach('south',s,87.40,2.24,base)
    g.approach('east',r,-27.78,2.16,base)
    g.face('x',s-.12,l,r,base,ceil,[[83.47,1.77,.99,2.34],[87.4,2.24,0,2.40]])
    g.face('x',n+.12,l,r,base,ceil,[[84.51,2.02,1.10,2.31],[89.70,1.80,1.04,2.32]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-29.53,2.09,1.05,2.38],[-24.10,1.86,1.04,2.37]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-27.78,2.16,0,2.37],[-24.22,1.92,1.11,2.31]])
    g.face('x',-26.45,l+.24,r-.24,base,ceil,[[87.4,2.82,0,2.31]],'partition',.17)
    g.solid('sill',81.39,84.02,-31.88,-29.82,base,base+.59)
    g.solid('sill',90.00,92.17,-24.66,-22.52,base,base+.56)
    const roof=g.solid('roof',l-.35,r+.39,n-.36,s+.36,ceil,cap)!
    return {id:'gray-hill-cottage',finish:'stone-plaster',base,bounds:rect(l,r,n,s),roof,pitch:{h:1.12,a:0,c:3.55},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[timber,cottage]
  const courts=[rect(83.7,97.1,-20.89,-14.02),rect(87.85,100.6,-2.52,5.82)]
  const paving=[...courts,rect(95.25,100.06,-19.07,4.05),rect(83.70,98.7,-23.1,-18.44),
    rect(92.50,103.16,-29.59,-26.08),rect(99.23,103.54,-28.04,-16.40),rect(78.00,88.15,-1.75,1.37)]
  const clearings=[...paving,rect(80.66,96.95,-14.5,-3.02),rect(79.74,93.27,-33.6,-20.19)]
  const waypoints=[
    [92,3],[92,-8.86],[87.90,-8.86],[87.90,-17.48],[87.40,-17.48],[87.40,-27.78],
    [102.34,-27.78],[102.34,-18],[98.24,-18],[98.24,3],[92,3],
  ].map(([x,z])=>at(x,z))
  const vista=[
    [92,3],[88,1],[81,0],[73,-4],[63,-8],[55,-11],[47,-15],[41,-17],[34,-22],[30,-25],[25,-29],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorTambangArea,buildings,courts,paving,clearings,waypoints,vista,entry,
    walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:TambangSite|undefined
export function exteriorTambang():TambangSite{return site??=buildSite()}
export function exteriorTambangArrival(){return {...entry,yaw:0}}
export function exteriorTambangRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorTambang().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
