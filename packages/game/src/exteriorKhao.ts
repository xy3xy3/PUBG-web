import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type KhaoBuilding=CampHall&Readonly<{
  id:string;finish:'tide-timber'|'lime-store';bounds:Bounds;base:number;roof:CampHallBox
  pitch:Pitch;doors:readonly Door[]
}>
export type KhaoSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly KhaoBuilding[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Khao')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorKhaoArea=rect(-53,14,-52,46)
export const exteriorKhaoFocus=at(-18,-7)

// The coastal yard follows the source terrain. Raised timber and a larger
// storehouse are our own plans, not any edition's inferred floor plan.
function buildSite():KhaoSite{
  const warehouse=(():KhaoBuilding=>{
    const g=builder(),l=-24,r=-2,n=-43,s=-25
    const base=g.foundation(l,r,n,s),cap=base+4.27,ceil=cap-.24
    g.approach('south',s,-12.10,4.18,base)
    g.approach('north',n,-12.10,3.39,base)
    g.approach('east',r,-31.70,2.76,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [-20.43,3.14,1.40,3.28],[-12.10,3.39,0,3.35],[-5.63,2.87,1.53,3.30],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-20.29,3.32,1.34,3.25],[-12.10,4.18,0,3.38],[-5.73,2.79,1.53,3.27],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-39.30,3.01,1.26,3.27],[-32.23,2.45,1.32,3.31],[-27.50,2.65,1.36,3.18],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [-38.48,3.36,1.44,3.37],[-31.70,2.76,0,2.80],[-27.22,2.29,1.34,3.24],
    ])
    g.face('z',-16.85,-42.76,-25.24,base,ceil,[[-37.87,2.59],[-31.70,2.68]],'partition',.18)
    g.solid('sill',-23.51,-19.81,-41.98,-39.61,base,base+.79)
    g.solid('sill',-7.10,-2.58,-42.37,-40.58,base,base+.68)
    const roof=g.solid('roof',l-.40,r+.40,n-.42,s+.45,ceil,cap)!
    const {floors,walls,stairs,doors}=g
    return {id:'road-storehouse',finish:'lime-store',walls,floors,stairs,doors,base,roof,
      entry:doors[0].entry,bounds:rect(l,r,n,s),pitch:{h:2.58,a:5.32,c:0}}
  })()

  const timber=(():KhaoBuilding=>{
    const g=builder(),l=-41.5,r=-24.25,n=20.5,s=34.25
    let crest=-Infinity
    for(let i=0;i<=24;i++)for(let j=0;j<=24;j++)
      crest=Math.max(crest,ground(l+(r-l)*i/24,n+(s-n)*j/24))
    const base=crest+2.46,deck=.26,cap=base+3.24,ceil=cap-.22
    // Open undercroft: columns and the floor are separate. Ground-level
    // walkers enter it from either side without being snapped to the deck.
    g.solid('floor',l,r,n,s,base-deck,base)
    for(const x of [-41.04,-35.03,-29.04,-24.69])for(const z of [20.92,33.84])
      g.solid('column',x-.145,x+.145,z-.145,z+.145,ground(x,z)-.12,base-deck)
    for(const x of [-41.04,-24.69]){
      const z=29.67
      g.solid('column',x-.128,x+.128,z-.128,z+.128,ground(x,z)-.12,base-deck)
    }
    g.approach('north',n,-32.10,2.83,base)
    g.approach('south',s,-32.10,2.68,base)
    g.face('x',n+.12,l,r,base,ceil,[[-37.90,2.43,1.08],[-32.10,2.83],[-27.75,2.17,1.16]])
    g.face('x',s-.12,l,r,base,ceil,[[-37.22,2.72,1.06],[-32.10,2.68],[-27.43,2.16,1.11]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[23.56,2.06,1.1],[26.85,2.80],[30.89,2.22,1.07]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[24.19,2.50,1.05],[30.17,2.56,1.16]])
    g.face('z',-28.42,n+.24,s-.24,base,ceil,[[26.75,2.43],[31.35,2.29]],'partition',.18)
    g.solid('sill',-40.99,-37.82,31.68,33.70,base,base+.57)
    g.solid('sill',-28.10,-24.72,21.01,22.33,base,base+.65)

    // Walk through the west door to a shaded veranda. The raised edge
    // and porch posts are physical and the narrower roof stays walkable.
    const edge=-44.65,porchN=21.7,porchS=32.9,porchCap=base+2.72
    g.solid('floor',edge,l,porchN,porchS,base-deck,base)
    g.solid('roof',edge-.12,l,porchN-.16,porchS+.16,porchCap-.18,porchCap)
    for(const z of [22.15,32.46]){
      const x=-44.33
      g.solid('column',x-.12,x+.12,z-.135,z+.135,ground(x,z)-.105,base-deck)
      g.solid('column',x-.12,x+.12,z-.135,z+.135,base,porchCap-.18)
    }
    g.face('z',edge+.065,porchN,porchS,base,base+1.06,[],'rail',.13)
    for(const z of [porchN+.065,porchS-.065])
      g.face('x',z,edge+.13,l,base,base+.98,[],'rail',.13)
    const roof=g.solid('roof',l-.37,r+.38,n-.35,s+.38,ceil,cap)!
    const {floors,walls,stairs,doors}=g
    return {id:'shore-timber',finish:'tide-timber',walls,floors,stairs,doors,base,roof,
      entry:doors[0].entry,bounds:rect(l,r,n,s),pitch:{h:1.99,a:4.18,c:0}}
  })()

  const buildings=[warehouse,timber]
  const courts=[rect(-21.96,-6.12,9.8,21.32)]
  const paving=[
    rect(-15.94,-9.32,-25.3,-8.8),rect(-15.82,-9.8,-9.1,6.7),rect(-16.5,-10.03,4.75,18.9),
    rect(-14.83,-9.36,-50.75,-42.88),rect(-2.2,4.76,-33.67,-29.67),
    rect(-24.65,-16.04,18.47,28.28),rect(-44.81,-22.12,25.02,27.52),rect(-48.9,-44.81,24.91,36.02),
    rect(-34.8,-29.5,12.45,20.65),rect(-34.88,-29.36,34.1,42.40),...courts,
  ]
  const clearings=[...paving,rect(-25.8,2.8,-45.1,-23.8),rect(-45.7,-23.12,19.46,35.73)]
  const waypoints=[[-13,17],[-20,25],[-22,26.2],[-46,26.2],[-48,35]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorKhaoArea,buildings,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:KhaoSite|undefined
export function exteriorKhao():KhaoSite{return site??=buildSite()}
export function exteriorKhaoArrival(){
  const {entry,buildings}=exteriorKhao(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorKhaoRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorKhao().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
