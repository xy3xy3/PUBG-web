import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type MyltaBuilding=CampHall&Readonly<{
  id:'terra-shop-row'|'pale-lane-house';finish:'warm-shop-row'|'pale-lane'
  base:number;upper?:number;bounds:Bounds;roof:CampHallBox;pitch?:Pitch;doors:readonly Door[]
}>
export type MyltaSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly MyltaBuilding[]
  edging:readonly CampHallBox[];courts:readonly Bounds[];paving:readonly Bounds[]
  clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Mylta')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorMyltaArea=rect(-39,57,-45,23)
export const exteriorMyltaFocus=at(7,-17)

// Original small-town shopfronts and an open yard south of the old road.
// This is the town, separate from the other Power landmark, on dry terrain.
function buildSite():MyltaSite{
  const shops=(():MyltaBuilding=>{
    const g=builder(),l=-24,r=8,n=-34,s=-15
    const base=g.foundation(l,r,n,s),upper=base+3.20,cap=upper+3.02,slab=.23
    g.approach('north',n,-17,3.78,base)
    g.approach('south',s,-17,2.98,base)
    g.approach('east',r,-20.4,2.85,base)
    g.approach('north',n,1,3.45,base)
    const left=-4.80,right=-1.75,head=-30.20,foot=-21.50
    for(const [x,X,z,Z] of [[l,left,n,s],[right,r,n,s],[left,right,n,head],[left,right,foot,s]])
      g.solid('floor',x,X,z,Z,upper-slab,upper)
    g.run(left,right,head,foot,base,upper,'-z')
    for(const x of [left-.08,right+.08])g.face('z',x,head,foot,upper,upper+.93,[],'rail',.16)
    g.face('x',foot+.08,left-.16,right+.16,upper,upper+.93,[],'rail',.16)

    for(const y of [base,upper]){
      const low=y===base,top=low?upper-slab:cap-slab
      const front:Opening[]=[[-21.52,2.57,1.10],[-17,low?3.78:2.68,low?0:1.10,2.52],
        [-10.26,3.37,1.11],[-5.34,2.68,1.10],[1,low?3.45:2.95,low?0:1.10,2.57],[5.82,2.28,1.12]]
      const south:Opening[]=[[-21.61,2.53,1.09],[-17,low?2.98:2.76,low?0:1.10],
        [-11.05,3.06,1.12],[-5.86,2.95,1.11],[-.07,3.06,1.10],[5.35,2.42,1.14]]
      g.face('x',n+.12,l,r,y,top,front)
      g.face('x',s-.12,l,r,y,top,south)
      g.face('z',l+.12,n+.24,s-.24,y,top,
        [[-30.46,3.16,1.10],[-24.46,2.84,1.12],[-18.41,2.89,1.07]])
      g.face('z',r-.12,n+.24,s-.24,y,top,
        [[-30.09,3.19,1.12],[-24.81,2.89,1.16],[-20.4,low?2.85:2.55,0,2.56],[-16.95,2.08,1.10]])
      g.face('z',-10.29,n+.24,s-.24,y,top,[[-27.86,3.13],[-20.4,3.35]],'partition',.18)
    }
    g.solid('sill',-23.20,-20.51,-33.04,-30.48,base,base+.67)
    g.solid('sill',4.17,7.33,-33.42,-31.73,base,base+.64)
    g.solid('sill',-9.68,-6.13,-18.05,-15.58,upper,upper+.62)

    // A continuous low awning marks the row without hiding the two shop
    // openings. Real supports and doors all use the same shared boxes.
    const soffit=base+2.83,outer=-37.23
    g.solid('roof',-22.86,4.13,outer,n,soffit,soffit+.18)
    for(const x of [-22.47,-13.31,-3.51,3.76]){
      const z=-36.85
      g.solid('column',x-.121,x+.121,z-.13,z+.13,ground(x,z)-.091,soffit)
    }
    const galleryE=10.24,galleryN=-22.89,galleryS=-17.95
    g.solid('floor',r,galleryE,galleryN,galleryS,upper-slab,upper)
    for(const z of [galleryN+.075,galleryS-.075]){
      g.face('x',z,r,galleryE,upper,upper+.94,[],'rail',.15)
      const x=galleryE-.29
      g.solid('column',x-.109,x+.109,z-.111,z+.111,ground(x,z)-.09,upper-slab)
    }
    g.face('z',galleryE-.075,galleryN+.15,galleryS-.15,upper,upper+.94,[],'rail',.15)
    const roof=g.solid('roof',l-.26,r+.27,n-.27,s+.28,cap-slab,cap)!
    for(const z of [n-.146,s+.151])g.face('x',z,l-.14,r+.15,cap,cap+.29,[],'sill',.14)
    for(const x of [l-.07,r+.08])g.face('z',x,n-.076,s+.081,cap,cap+.29,[],'sill',.14)
    g.solid('sill',-21.22,-17.90,-32.16,-29.58,cap,cap+.36)
    return {id:'terra-shop-row',finish:'warm-shop-row',base,upper,bounds:rect(l,r,n,s),roof,doors:g.doors,
      entry:g.doors[0].entry,stairs:g.stairs,floors:g.floors,walls:g.walls}
  })()

  const house=(():MyltaBuilding=>{
    const g=builder(),l=27,r=49,n=-25,s=-9
    const base=g.foundation(l,r,n,s),cap=base+3.02,ceil=cap-.225
    g.approach('north',n,39,2.86,base)
    g.approach('south',s,39,2.64,base)
    g.face('x',n+.12,l,r,base,ceil,[[31.24,2.74,1.19],[35.03,2.22,1.17],[39,2.86],[45.03,2.94,1.17]])
    g.face('x',s-.12,l,r,base,ceil,[[31.34,2.83,1.18],[35.02,2.22,1.18],[39,2.64],[45.14,2.88,1.21]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-21.54,2.51,1.17],[-14.98,2.69,1.18],[-11.24,1.89,1.22]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-21.82,2.32,1.18],[-16.87,2.62,1.20],[-11.57,2.00,1.21]])
    g.face('x',-17.36,l+.24,r-.24,base,ceil,[[32.78,2.65],[39,2.85]],'partition',.18)
    g.solid('sill',27.49,31.49,-14.46,-11.88,base,base+.65)
    g.solid('sill',44.68,48.39,-24.23,-21.94,base,base+.73)
    const roof=g.solid('roof',l-.36,r+.38,n-.37,s+.37,ceil,cap)!
    return {id:'pale-lane-house',finish:'pale-lane',base,bounds:rect(l,r,n,s),roof,
      pitch:{h:1.73,a:5.17,c:0},entry:g.doors[0].entry,doors:g.doors,
      stairs:g.stairs,floors:g.floors,walls:g.walls}
  })()

  const buildings=[shops,house],borders=builder(),edging:CampHallBox[]=[]
  for(const [l,r,z] of [[6.78,12.18,8.71],[13.02,18.72,8.71],[26.18,31.79,8.71],[32.54,37.80,8.71]]){
    const heights=[ground(l,z),ground((l+r)/2,z),ground(r,z)]
    edging.push(borders.solid('rail',l,r,z-.115,z+.115,Math.min(...heights)-.11,Math.max(...heights)+.57)!)
  }
  const courts=[rect(-10.81,45.2,-8.65,12.23),rect(10.8,25.76,-20.92,-7.67)]
  const paving=[...courts,rect(-20.04,-14.02,-43.87,-33.85),rect(-2.06,4.02,-40.59,-33.865),
    rect(-19.82,-14.07,-15.16,-5.94),rect(7.85,17.11,-22.72,-18.0),
    rect(35.94,42.17,-31.09,-24.86),rect(36.19,41.85,-9.15,-2.55)]
  const clearings=[...paving,rect(-25.13,11.46,-38.14,-13.63),rect(25.43,50.43,-26.34,-8.06)]
  const waypoints=[[-17,-43],[-17,-9],[-17,-5],[16,-5],[39,1],[39,-30.5],[21,-31],[16,-27],[14,-40],[-17,-43]]
    .map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorMyltaArea,buildings,edging,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...buildings.flatMap(b=>b.walls),...borders.walls],floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:MyltaSite|undefined
export function exteriorMylta():MyltaSite{return site??=buildSite()}
export function exteriorMyltaArrival(){
  const {entry,buildings}=exteriorMylta(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorMyltaRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorMylta().buildings.find(r=>r.roof===b)
  if(!building?.pitch)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
