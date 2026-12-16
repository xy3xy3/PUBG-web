import {exteriorCaveCentre as centre,exteriorCavePool,exteriorCaveSky,exteriorCavePoolLevel} from './exteriorCaveProfile.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

export {exteriorCaveArea,exteriorCavePool} from './exteriorCaveProfile.js'
type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
export type CaveWalk=CampHall&Readonly<{
  centre:Point;bounds:Bounds;skylight:Bounds;pool:typeof exteriorCavePool;
  clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const world=(x:number,z:number):Point=>({x:x+centre.x,z:z+centre.z})
const deck=10.38

function buildCave():CaveWalk{
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  const ground=(x:number,z:number)=>{const p=world(x,z);return exteriorHeight('sanhok',p.x,p.z)}
  const bounds=(l:number,r:number,n:number,s:number):Bounds=>
    ({...world((l+r)/2,(n+s)/2),w:r-l,d:s-n})
  function rock(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r<=l||s<=n||hi<=lo)return
    const group=kind==='foundation'||kind==='floor'||kind==='roof'?floors:walls
    group.push({kind,...bounds(l,r,n,s),y:(lo+hi)*.5,h:hi-lo})
  }
  function flight(l:number,r:number,n:number,s:number,low:number,high:number,up:CampHallStair['up']){
    stairs.push({...bounds(l,r,n,s),low,high,up})
  }

  // Broken sedimentary ribs pressed into the terrain, not a doorway
  // closed by the original heightfield. An actual roof surface is shared
  // with survey collision and the open shaft is never filled by a slab.
  function ledge(l:number,r:number,n:number,s:number,under:number,top:number){
    rock('roof',l,r,n,s,under,top)
    if(r-l>4.5&&s-n>4.5)
      rock('roof',l+.8,r-.96,n+.71,s-.82,top,top+.50)
  }
  ledge(5.0,19.6,-28.7,-15.0,11.97,12.90)
  ledge(2.7,15.4,-15.0,-5.4,12.18,13.58)
  ledge(2.9,15.1,-5.4,.95,12.29,13.96)
  ledge(9.15,15.05,.95,8.4,12.58,14.04)
  ledge(-18.2,-7.5,1.6,11.3,12.60,14.10)
  ledge(-18.75,-7.5,11.3,19.1,12.74,14.20)
  ledge(-18.60,-6.3,19.1,24.4,12.77,14.00)
  ledge(-16.6,-7.3,24.4,26.95,12.88,13.78)
  ledge(-5.0,9.15,-6.4,.95,12.52,13.83)

  // Uneven inward shelves rather than a square cut-out. These are
  // additions to the shared roof, so the view and landing agree.
  rock('roof',-7.5,-5.5,11.96,14.55,13.02,14.20)
  rock('roof',-5.5,-4.35,12.27,14.13,13.32,14.07)
  rock('roof',7.02,9.15,4.84,7.33,12.95,14.04)

  // The covered turns have irregular side piers. The lower near edges
  // read like split rock and are solid even at the mouth or in water.
  const outcrops=[
    [11,18,-30,-27.2,11.48],[14.2,18,-17.2,-15.0,11.97],
    [1.55,4.55,-19.3,-10.6,12.18],[13.5,16.7,-12.5,-7.0,12.18],
    [1.2,4.35,-6.7,-3.3,12.29],[13.8,15.9,-4.3,.4,12.29],
    [13.4,16.4,3.9,9.15,12.58],[-17.8,-15.1,1.3,8.3,12.60],
    [-18.2,-15.05,11.7,18.25,12.74],[-8.9,-7.4,2.78,6.24,12.6],
    [-17.5,-15.1,18.9,26.5,12.88],[-8.7,-6.2,20.4,26.2,12.88],
  ] as const
  for(const [l,r,n,s,y] of outcrops){
    const at=ground((l+r)/2,(n+s)/2)-.16
    rock('wall',l,r,n,s,Math.min(at,9.16),y)
  }

  // The basin has a broken rocky lip, two underwater stair entries and
  // a raised footbridge across its narrowest stretch. Water is clipped
  // to the same plan as the physics; no invented coastal tunnel.
  rock('floor',-5.8,7.5,8.40,11.60,deck-.24,deck)
  flight(7.5,10.75,8.4,11.6,ground(10.75,10)+.02,deck,'-x')
  flight(-9.05,-5.8,8.4,11.6,ground(-9.05,10)+.02,deck,'x')
  for(const z of [8.48,11.52])rock('rail',-5.8,7.5,z-.065,z+.065,deck,deck+.86)
  for(const [x,z] of [[-5.25,8.5],[7.05,8.5],[-5.25,11.5],[7.05,11.5]]){
    rock('column',x-.16,x+.16,z-.16,z+.16,ground(x,z)-.17,deck-.24)
  }
  flight(-2.54,.44,2.92,6.23,8.43,9.5,'-z')
  flight(1.65,4.42,13.2,17,8.42,9.5,'z')
  for(const [l,r,n,s,y] of [[-6.2,-2.54,3.53,4.24,9.9],[.44,7.83,3.65,4.12,9.74],
    [-6.26,1.65,14.95,15.8,9.94],[4.42,7.92,14.92,15.55,9.76],
    [-6.33,-5.65,4.2,8.37,9.65],[-6.13,-5.68,11.63,14.95,9.82],
    [7.3,8.06,4.15,8.36,9.72],[7.37,8.1,11.67,14.91,9.68]]){
    rock('sill',l,r,n,s,8.02,y)
  }

  // A few floor boulders within the broad sky court conceal the join
  // with the old terrain without interrupting the narrow walkways.
  for(const [l,r,n,s,h] of [[-14.92,-13.84,-.4,1.74,.62],[10.75,12.51,12.72,14.47,.48],
    [-4.92,-3.33,16.52,18.48,.76],[-13.05,-11.63,-3.55,-1.35,.88],[11.87,13.4,-18.45,-17.15,.58]]){
    const y=ground((l+r)/2,(n+s)/2)
    rock('column',l,r,n,s,y-.18,y+h)
  }
  const clearings=[bounds(0,22,-29,2),bounds(-19,15,0,26),bounds(-16,-8,25,48)]
  return {centre,bounds:bounds(-22,21,-31,29),skylight:exteriorCaveSky,pool:exteriorCavePool,clearings,
    walls,floors,stairs,entry:world(42,-22),
    waypoints:[world(42,-22),world(9,-22),world(9,6.5),world(10.65,6.5),world(10.65,10),
      world(-10.4,10),world(-12,10),world(-12,48)]}
}

let cave:CaveWalk|undefined
export function exteriorCave():CaveWalk{return cave??=buildCave()}
export function exteriorCaveArrival(){return {...exteriorCave().entry,yaw:-Math.PI/2}}

export function exteriorCaveWater(x:number,z:number){
  const level=exteriorCavePoolLevel(x,z)
  if(level!==undefined&&exteriorHeight('sanhok',x,z)<level)return level
}
