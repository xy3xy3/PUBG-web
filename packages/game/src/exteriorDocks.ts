import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
export type HarborWalk=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;lower:number
  berths:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[]
}>

// Fit a small fictional harbor to the existing trail's coastal endpoint.
// Carry the structure above the tidal bed; neither grade the wooded bank
// nor change the exterior water, road, or regular multiplayer map.
const anchor=exteriorAnchors('sanhok').find(a=>a.name==='Docks')!
const centre={x:anchor.east,z:anchor.south}
export const exteriorDocksArea:Bounds={x:centre.x+20,z:centre.z-5,w:96,d:90}

function buildDocks():HarborWalk{
  const {x,z}=centre
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  const base=5.35,lower=3.35
  const ground=(i:number,j:number)=>exteriorHeight('sanhok',x+i,z+j)
  const bounds=(l:number,r:number,n:number,s:number):Bounds=>
    ({x:x+(l+r)*.5,z:z+(n+s)*.5,w:r-l,d:s-n})
  function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    const group=kind==='foundation'||kind==='floor'||kind==='roof'?floors:walls
    group.push({kind,...bounds(l,r,n,s),y:(lo+hi)*.5,h:hi-lo})
  }
  function deck(kind:'foundation'|'floor',l:number,r:number,n:number,s:number,y:number,h=.34){
    solid(kind,l,r,n,s,y-h,y)
  }
  function rail(axis:'x'|'z',at:number,a:number,b:number,y:number){
    if(axis==='x')solid('rail',a,b,at-.09,at+.09,y,y+.96)
    else solid('rail',at-.09,at+.09,a,b,y,y+.96)
  }
  function pile(i:number,j:number,top:number,size=.58){
    const q=size*.5
    solid('column',i-q,i+q,j-q,j+q,ground(i,j)-.53,top)
  }
  function flight(l:number,r:number,n:number,s:number,low:number,high:number,up:CampHallStair['up']){
    stairs.push({...bounds(l,r,n,s),low,high,up})
  }

  deck('foundation',4,30,-26,-10,base,.58)
  for(const i of [4.65,13.3,21.45,29.32])for(const j of [-25.32,-17.52,-10.66])
    if(ground(i,j)<base-.67)pile(i,j,base-.58,.88)
  rail('x',-25.93,4.08,7.6,base);rail('x',-25.93,12.4,29.92,base)
  rail('x',-10.08,4.08,29.92,base);rail('z',4.08,-25.93,-10.08,base)
  rail('z',29.92,-25.93,-16.75,base);rail('z',29.92,-11.25,-10.08,base)
  flight(7.6,12.4,-30,-26,ground(10,-30)+.035,base,'z')
  flight(30,36,-16.75,-11.25,lower,base,'-x')

  // Off-centre cargo shed and smaller weigh office; a walker can cut
  // through doors or circle them without walking into the furniture.
  const portal=2.38
  function shed(l:number,r:number,n:number,s:number,h:number,door:[number,number],atNorth=false){
    const wall=.25,soffit=base+h
    const closed=atNorth?s-wall:n,open=atNorth?n:s-wall
    solid('wall',l,r,closed,closed+wall,base,soffit)
    solid('wall',l,l+wall,n+wall,s-wall,base,soffit)
    solid('wall',r-wall,r,n+wall,s-wall,base,soffit)
    solid('wall',l,door[0],open,open+wall,base,soffit)
    solid('wall',door[1],r,open,open+wall,base,soffit)
    solid('lintel',door[0],door[1],open,open+wall,base+portal,soffit)
    solid('roof',l-.38,r+.38,n-.38,s+.38,soffit,soffit+.18)
    solid('roof',l-.18,r+.18,n+.12,s-.12,soffit+.18,soffit+.34)
  }
  shed(19.4,28.8,-24.85,-17.75,4.02,[21.15,26.75])
  shed(4.98,8.55,-20.1,-15.8,2.92,[5.70,7.69],true)
  solid('partition',25.7,27.7,-23.82,-22.32,base,base+1.18)
  solid('partition',20.65,22.2,-23.64,-22.33,base,base+1.42)
  solid('sill',14.18,16.92,-24.82,-23.38,base,base+.54)

  // Pier returns around the working harbor, with full sky and ample depth
  // below its raised deck. Isolated piles leave clear swimming lanes.
  deck('floor',36,58,-18,-10,lower)
  deck('floor',50,58,-10,10,lower)
  deck('floor',0,58,10,18,lower)
  for(const i of [39.7,45.3,51.3,57.25])for(const j of [-17.25,-10.75])pile(i,j,lower-.34)
  for(const j of [-7,-2.2,3.4,8.7])for(const i of [50.78,57.25])pile(i,j,lower-.34)
  for(const i of [1.9,7.6,13.5,19.1,25.2,35.8,40.6,46.6,52.8,57.25])
    for(const j of [10.75,17.25])pile(i,j,lower-.34)

  rail('x',-17.9,36.08,57.92,lower);rail('x',-10.08,36.08,49.92,lower)
  rail('z',36.08,-17.92,-16.75,lower);rail('z',36.08,-11.25,-10.08,lower)
  rail('z',57.9,-17.92,17.92,lower);rail('z',50.08,-9.92,9.92,lower)
  rail('x',10.08,.08,49.92,lower)
  rail('x',17.9,.08,40,lower);rail('x',17.9,44.6,57.92,lower)
  rail('z',.1,10.08,12,lower);rail('z',.1,16,17.92,lower)
  flight(-6,0,12,16,ground(-6,14)+.035,lower,'x')
  // The low end is underwater, below the floating explorer's step reach
  // limit. A swimmer can walk up directly; leave the center unobstructed.
  flight(40,44.6,18,30,-.84,lower,'-z')
  for(const i of [40.22,44.38])for(const [j,y] of [[20.2,2.59],[25,.91]])
    pile(i,j,y-.11,.42)

  // Mooring posts and crates identify the two dry piers. Water polygons are
  // only marked for rendering and never change collision or sea level.
  for(const [i,j] of [[38.1,-16.93],[56.9,-8],[56.88,6.1],[47.7,16.91],[34.8,16.98],[11.4,11.05]]){
    solid('column',i-.26,i+.26,j-.26,j+.26,lower,lower+.63)
  }
  solid('partition',46,48.6,-17.18,-15.97,lower,lower+1.16)
  solid('partition',55.18,57.18,-15.1,-13.92,lower,lower+.76)
  solid('partition',8.17,10.96,11.23,12.72,lower,lower+.92)
  solid('sill',23.38,26.05,15.64,17,lower,lower+.48)

  const berths=[bounds(59.5,67,-7,8),bounds(5,18,19.5,26)]
  const paving=[bounds(7.6,12.4,-37,-26)]
  const clearings=[bounds(4,30,-26,-10),bounds(7.6,12.4,-33,-26),bounds(-6,4,12,16)]
  return {centre,bounds:bounds(-6,58,-30,30),base,lower,berths,paving,clearings,
    walls,floors,stairs,entry:{x:x+10,z:z-33}}
}

let docks:HarborWalk|undefined
export function exteriorDocks():HarborWalk{return docks??=buildDocks()}
export function exteriorDocksArrival(){return {...exteriorDocks().entry,yaw:Math.PI}}
