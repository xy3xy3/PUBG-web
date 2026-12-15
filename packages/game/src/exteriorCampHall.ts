import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import {exteriorHeight} from './exteriorElevation.js'
import {bootcampFooting,exteriorBootcampCentre} from './exteriorBootcampLayout.js'

export {bootcampAt,bootcampRect,exteriorBootcampArea,exteriorBootcampCentre,exteriorBootcampLayout} from './exteriorBootcampLayout.js'

type Kind='column'|'wall'|'partition'|'rail'|'floor'|'roof'|'foundation'|'lintel'|'sill'
export type CampHallBox=Readonly<{
  x:number;y:number;z:number;w:number;h:number;d:number;kind:Kind
}>
export type CampHallStair=Readonly<{
  x:number;z:number;w:number;d:number;low:number;high:number;up:'x'|'-x'|'z'|'-z'
}>
export type CampHall=Readonly<{
  walls:readonly CampHallBox[]
  floors:readonly CampHallBox[]
  stairs:readonly CampHallStair[]
  entry:Readonly<{x:number;z:number}>
}>

type RoomPlan=Readonly<{
  id:string;extent:readonly [number,number,number,number];doors:readonly (readonly [Door['side'],number,number])[]
  wall:number;second?:number
}>
export type BootcampCorePart=CampHall&Readonly<{
  id:string;bounds:Bounds;doors:readonly (Door&{via?:readonly Point[]})[];base:number;roof:CampHallBox
  upper?:Readonly<{y:number;stair:CampHallStair;landing:Point}>
  roofAccess?:Readonly<{y:number;stair:CampHallStair;landing:Point}>
}>

const {at,rect,ground,builder}=campBuilder(exteriorBootcampCentre)
// Three uneven masses form an open C. They settle on individually measured
// ground and keep a real open court, not a copied or mirrored indoor plan.
const modules:readonly RoomPlan[]=[
  {id:'west-spine',extent:[-38.55,-12.4,35.3,77.85],wall:3.29,second:2.98,
    doors:[['west',57.55,3.25],['east',51.35,3.14],['north',-34.9,2.75],['south',-26.8,2.57]]},
  {id:'north-arm',extent:[-12.4,2.2,31.6,47.4],wall:3.26,
    doors:[['north',-4.92,2.65]]},
  {id:'north-arm-tip',extent:[2.2,28.2,31.6,47.4],wall:3.39,
    doors:[['south',11.6,3.21],['north',6.15,2.65],['east',39.14,2.62]]},
  {id:'south-arm',extent:[-12.4,-1.5,64.6,80.1],wall:3.07,
    doors:[['south',-6.95,2.49]]},
  {id:'south-arm-step',extent:[-1.5,9.2,64.6,80.1],wall:2.94,
    doors:[['north',3.76,2.49]]},
  {id:'south-arm-tip',extent:[9.2,26.9,64.6,80.1],wall:3.48,
    doors:[['north',17.11,3.06],['south',14.7,2.71],['east',72.5,2.46]]},
  {id:'low-west-return',extent:[-45.2,-38.55,65.3,76.1],wall:2.74,
    doors:[['south',-42,2.26]]},
]

function buildPart(p:RoomPlan):BootcampCorePart{
  const [l,r,n,s]=p.extent,g=builder(),bounds=rect(l,r,n,s)
  let low=Infinity,high=-Infinity
  for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
    const y=ground(l+(r-l)*i/24,n+(s-n)*j/24)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  const base=high+.15,top=base+p.wall,cap=top+(p.second??0),th=.25,slab=.22
  const supports=bootcampFooting(bounds,base,low,(x,z)=>exteriorHeight('sanhok',x,z))
  g.floors.push(...supports.slabs);g.walls.push(...supports.piers)
  const edge:Record<Door['side'],number>={west:l,east:r,north:n,south:s}
  let courtDoor:(Door&{via:readonly Point[]})|undefined
  for(const [side,offset,width] of p.doors){
    if(p.id!=='west-spine'||side!=='east'){g.approach(side,edge[side],offset,width,base);continue}
    // Follow the hillside with a parallel stair and small turn landing,
    // not a short, steep ramp rising straight across the entire court.
    const c=-9.66,a=c-1.74,b=c+1.74,v=offset+1.74,foot=62.94
    const t=r+4.51,deck=rect(r,t,offset-1.74,v)
    const supports=bootcampFooting(deck,base,Math.min(ground(r,offset),ground(t,offset)),(x,z)=>exteriorHeight('sanhok',x,z))
    g.floors.push(...supports.slabs);g.walls.push(...supports.piers)
    g.run(a,b,v,foot,Math.min(base-.03,ground(c-.74,foot),ground(c+.74,foot))+.015,base,'-z')
    g.solid('rail',t-.14,t,offset-1.74,v,base,base+.82)
    g.solid('rail',r,t-.14,offset-1.74,offset-1.59,base,base+.82)
    courtDoor={side,entry:at(c,foot+.62),via:[at(c,offset)],inside:at(r-1.1,offset),width}
  }
  for(const side of ['north','south','west','east'] as const){
    const alongX=side==='north'||side==='south',low=side==='north'||side==='west'
    const start=alongX?l:n+th,stop=alongX?r:s-th,mid=edge[side]+(low?1:-1)*th*.5
    const atDoor=p.doors.filter(([q])=>q===side).map(([,u,w])=>[u,w] as const)
    const count=Math.max(2,Math.floor((stop-start)/7.3))
    const upper=Array.from({length:count},(_,i)=>[start+(stop-start)*(i+.75)/(count+.52),count>3?2.70:2.28,1.0,2.58] as const)
    const ground=upper.filter(([u,w])=>atDoor.every(([v,d])=>Math.abs(u-v)>(w+d)*.5+.42))
    g.face(alongX?'x':'z',mid,start,stop,base,top-slab,[...ground,...atDoor].sort((a,b)=>a[0]-b[0]),'wall',th)
    if(p.second)g.face(alongX?'x':'z',mid,start,stop,top,cap-slab,upper,'wall',th)
  }
  let upper:BootcampCorePart['upper']
  if(p.second){
    const x0=l+6.15,x1=x0+3.12,t=n+8.21,b=t+10.52
    for(const [a,d,e,f] of [[l,x0,n,s],[x1,r,n,s],[x0,x1,n,t],[x0,x1,b,s]])
      g.solid('floor',a,d,e,f,top-slab,top)
    g.run(x0,x1,t,b,base,top,'z')
    const stair=g.stairs.at(-1)!
    for(const x of [x0-.075,x1+.075])g.solid('rail',x-.073,x+.073,t,b,top,top+.86)
    g.solid('rail',x0,x1,t-.15,t,top,top+.86)
    upper={y:top,stair,landing:at((x0+x1)*.5,b+1.29)}
  }
  if(p.id==='west-spine'){
    g.solid('sill',r-1.73,r-.44,n+10.6,n+14.5,base,base+.59)
    g.solid('sill',r-1.78,r-.43,s-12.7,s-9.1,base,base+.65)
  }
  if(p.id.endsWith('-arm-tip')){
    for(const side of ['north','south'] as const){
      const x=l+(side==='north'?5.1:9.6)
      if(p.doors.some(([q,o,w])=>q===side&&Math.abs(x-o)<w*.5+.56))continue
      if(side==='north')g.solid('partition',x,x+.20,n+th,n+4.75,base,top-slab)
      else g.solid('partition',x,x+.20,s-4.22,s-th,base,top-slab)
    }
  }
  let roof:CampHallBox,roofAccess:BootcampCorePart['roofAccess']
  if(p.second){
    // The quieter upper storey provides a second real staircase and an
    // open roof terrace. Both slabs share the exact stair holes.
    const a=l+13.6,b=a+2.96,i=n+23.84,j=i+10.58
    roof=g.solid('roof',l,a,n,s,cap-slab,cap)!
    g.solid('roof',b,r,n,s,cap-slab,cap)
    g.solid('roof',a,b,n,i,cap-slab,cap)
    g.solid('roof',a,b,j,s,cap-slab,cap)
    g.run(a,b,i,j,top,cap,'z')
    const stair=g.stairs.at(-1)!
    for(const x of [a-.075,b+.075])g.solid('rail',x-.074,x+.074,i,j,cap,cap+.84)
    g.solid('rail',a,b,i-.152,i,cap,cap+.84)
    for(const z of [n,s-.16])g.solid('rail',l,r,z,z+.16,cap,cap+.81)
    for(const x of [l,r-.16])g.solid('rail',x,x+.16,n+.16,s-.16,cap,cap+.81)
    roofAccess={y:cap,stair,landing:at((a+b)*.5,j+1.29)}
  }else roof=g.solid('roof',l,r,n,s,cap-slab,cap)!
  return {id:p.id,base,bounds,roof,doors:courtDoor?[g.doors[0],courtDoor,...g.doors.slice(1)]:g.doors,upper,roofAccess,entry:g.doors[0].entry,
    walls:g.walls,floors:g.floors,stairs:g.stairs}
}
let parts:readonly BootcampCorePart[]|undefined
export function exteriorBootcampCoreParts(){return parts??=modules.map(buildPart)}
let hall:CampHall|undefined
export function exteriorCampHall():CampHall{
  const buildings=exteriorBootcampCoreParts()
  return hall??={entry:buildings[0].entry,walls:buildings.flatMap(b=>b.walls),
    floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}
export function exteriorBootcampArrival(){
  const {entry,inside}=exteriorBootcampCoreParts()[0].doors[0]
  return {...entry,yaw:Math.atan2(inside.x-entry.x,entry.z-inside.z)}
}
