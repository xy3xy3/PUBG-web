import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Opening=readonly [centre:number,width:number,sill?:number,head?:number]
export type SchoolCampus=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;upper:number;
  gym:Bounds&Readonly<{level:number;head:number}>;
  skylight:Bounds;paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

// An independent teaching campus on the low saddle below the west ridge.
// Use two discrete plinths on the existing grade. No terrain or normal
// match footprints move, and the room plan is original to this campus.
const marker=exteriorAnchors('br').find(a=>a.name==='School')!
const centre={x:marker.east+31,z:marker.south-20}
const at=(x:number,z:number):Point=>({x:x+centre.x,z:z+centre.z})
export const exteriorSchoolArea:Bounds={...at(0,-3),w:111,d:79}

function buildCampus():SchoolCampus{
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  const base=11.36,upper=15.12,cap=18.96,slab=.26,gymBase=12.16,gymCap=18.31
  const box=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
  const grade=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight('br',p.x,p.z)}
  function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r<=l||s<=n||hi<=lo)return
    const group=kind==='foundation'||kind==='floor'||kind==='roof'?floors:walls
    group.push({kind,...box(l,r,n,s),y:(lo+hi)/2,h:hi-lo})
  }
  function flight(l:number,r:number,n:number,s:number,lo:number,hi:number,up:CampHallStair['up']){
    stairs.push({...box(l,r,n,s),low:lo,high:hi,up})
  }
  function face(axis:'x'|'z',at:number,lo:number,hi:number,base:number,top:number,
    openings:readonly Opening[]=[],kind:Kind='wall',width=.26){
    const emit=(a:number,b:number,y:number,z:number,k:Kind)=>{
      if(axis==='x')solid(k,a,b,at-width/2,at+width/2,y,z)
      else solid(k,at-width/2,at+width/2,a,b,y,z)
    }
    let last=lo
    for(const [pos,span,sill=0,head=sill?2.43:2.59] of openings){
      const l=pos-span/2,r=pos+span/2
      emit(last,l,base,top,kind);emit(l,r,base,base+sill,'sill');emit(l,r,base+head,top,'lintel')
      last=r
    }
    emit(last,hi,base,top,kind)
  }
  function pier(x:number,z:number,y:number,top:number,size=.42){
    const h=size/2
    solid('column',x-h,x+h,z-h,z+h,y,top)
  }

  solid('foundation',-39,9,-13,14,9.99,base)
  solid('foundation',17,41,-7,13,10.77,gymBase)
  flight(-16.25,-9.75,-19.6,-13,grade(-13,-19.6)+.02,base,'z')
  flight(-15.55,-10.45,14,19,grade(-13,19)+.024,base,'-z')
  flight(-43.5,-39,1.25,4.75,grade(-43.5,3)+.024,base,'x')
  flight(9,17,-2,2,base,gymBase,'x')
  flight(26.5,31.5,13,18,grade(29,18)+.024,gymBase,'-z')
  flight(29.55,33.65,-11.65,-7,grade(31.6,-11.65)+.024,gymBase,'z')
  // Entry canopy and link use civil-scale supports. Leave the south end
  // of the gym independently accessible from the outdoor gravel space.
  solid('roof',-18.25,-7.75,-16.45,-13,base+2.83,base+3.09)
  for(const i of [-17.68,-8.32])pier(i,-15.91,grade(i,-15.91)-.10,base+2.83,.49)
  solid('roof',9,17,-2.67,2.67,gymBase+2.77,gymBase+3.03)
  for(const i of [9.65,16.26])for(const j of [-2.38,2.38])
    pier(i,j,grade(i,j)-.12,gymBase+2.77,.46)

  // The sites read as different structures: a two-storey teaching block
  // and a lower, deeper single-volume hall with high horizontal windows.
  const wells=[[-28.55,-25.45,-4,5],[-14,-6,-3.5,4.5],[1.45,4.55,-4,5]] as const
  function plate(k:'roof'|'floor',l:number,r:number,n:number,s:number,top:number){
    solid(k,l,r,n,s,top-slab,top)
  }
  let left=-39
  for(const [l,r,n,s] of wells){
    plate('floor',left,l,-13,14,upper)
    plate('floor',l,r,-13,n,upper);plate('floor',l,r,s,14,upper)
    left=r
  }
  plate('floor',left,9,-13,14,upper)
  plate('roof',-39.3,-14,-13.35,14.35,cap);plate('roof',-6,9.3,-13.35,14.35,cap)
  plate('roof',-14,-6,-13.35,-3.5,cap);plate('roof',-14,-6,4.5,14.35,cap)
  for(const i of [-14.11,-5.89])face('z',i,-3.5,4.5,upper,upper+1.06,[],'rail',.17)
  for(const j of [-3.62,4.62])face('x',j,-14,-6,upper,upper+1.06,[],'rail',.17)
  for(const [i,up] of [[-27,'z'],[3,'-z']] as const){
    flight(i-1.55,i+1.55,-4,5,base,upper,up)
    for(const j of [i-1.64,i+1.64])face('z',j,-4,5,upper,upper+.94,[],'rail',.16)
    face('x',up==='z'?-4.09:5.09,i-1.64,i+1.64,upper,upper+.94,[],'rail',.16)
  }

  // Real slits through the exterior shell and real doors in the corridor
  // partitions. Neither glazing texture nor the camera supplies clearance.
  for(const floor of [base,upper]){
    const top=(floor===base?upper:cap)-slab
    face('x',-12.86,-39,9,floor,top,[
      [-34.1,3.45,.97],[-27.1,3.3,.97],[-21.4,2.8,.97],[-13,4.72,floor===base?0:.95],
      [-4.9,3.85,.97],[4.08,3.35,.97],
    ])
    face('x',13.86,-39,9,floor,top,[
      [-34.1,3.6,.98],[-27.25,3.4,.98],[-20.6,2.65,.98],[-13,4.5,floor===base?0:.98],
      [-4.88,3.75,.98],[4.08,3.4,.98],
    ])
    face('z',-38.86,-12.73,13.73,floor,top,[
      [-9.1,2.6,.96],[-3.2,2.55,.96],[3,3.43,floor===base?0:1.04],[9.95,2.75,.96],
    ])
    face('z',8.86,-12.73,13.73,floor,top,[
      [-9.6,2.85,.96],[-4.8,2.1,.96],[0,3.98,floor===base?0:.96],[8.38,3.0,1.02],
    ])
    for(const j of [-6.32,6.68])face('x',j,-38.73,8.73,floor,top,
      [[-32.8,2.61],[-22.8,2.41],[-13,4.26],[-2.7,2.48],[5.55,2.03]],'partition',.19)
    for(const i of [-28.95,-18.47,-7.35,1.96]){
      face('z',i,-12.73,-6.43,floor,top,[],'partition',.21)
      face('z',i,6.79,13.73,floor,top,[],'partition',.21)
    }
    for(const [l,r,n,s] of [[-37.8,-35.4,-11.9,-10.9],[-25.5,-23.25,11.75,12.82],
      [-5.25,-3.15,-11.8,-10.75],[4.5,7.18,11.83,12.91]]){
      solid('sill',l,r,n,s,floor,floor+.79)
    }
  }
  plate('roof',16.65,41.35,-7.35,13.35,gymCap)
  plate('roof',17.55,40.45,-4.88,10.88,gymCap+.26)
  face('z',17.13,-6.74,12.74,gymBase,gymCap-slab,[[-4.7,2.8,2.93,4.95],[0,4.03,0,3.15],[8.4,5.43,2.8,4.95]])
  face('z',40.87,-6.74,12.74,gymBase,gymCap-slab,[[-3.4,3.7,2.9,4.98],[3.7,4.9,2.9,4.98],[9.35,3.3,2.9,4.98]])
  face('x',-6.87,17,41,gymBase,gymCap-slab,[[21.8,4.6,2.93,4.98],[31.6,3.59,0,2.94],[37.7,3.78,2.93,4.98]])
  face('x',12.87,17,41,gymBase,gymCap-slab,[[21.6,4.58,2.93,4.98],[29,4.2,0,3.15],[37.53,4.85,2.93,4.98]])
  face('z',35.78,-6.74,-2.72,gymBase,gymBase+3.31,[],'partition',.21)
  face('x',-2.82,35.89,40.74,gymBase,gymBase+3.31,[[37.85,1.75]],'partition',.21)
  for(const i of [24.25,33.6])for(const j of [-6.22,12.22])pier(i,j,gymBase,gymCap-slab,.31)
  solid('sill',17.8,20.27,9.98,12.25,gymBase,gymBase+.81)

  const paving=[
    box(-31,22,-26,-13),box(-17,-9,-25,-13),box(17,41,13,23),
    box(-15.55,30.5,15,22.75),box(24.8,42,-15,-7),
  ]
  const clearings=[box(-43.5,9.3,-19.6,19),box(8.7,17.29,-2.67,2.67),box(16.65,41.35,-11.65,18),...paving]
  const waypoints=[
    [-13,-23],[-13,-4.92],[-27,-4.92],[-27,5.86],[-18.8,5.86],[-18.8,-5.1],
    [3,-5.1],[3,5.93],[6.8,5.93],[6.8,0],[28.8,0],[29,19.4],[-13,19.4],[-13,5],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:box(-44,42,-20,19),base,upper,gym:{...box(17,41,-7,13),level:gymBase,head:gymCap-gymBase},
    skylight:box(-14,-6,-3.5,4.5),paving,clearings,waypoints,walls,floors,stairs,entry:at(-13,-23)}
}

let school:SchoolCampus|undefined
export function exteriorSchool():SchoolCampus{return school??=buildCampus()}
export function exteriorSchoolArrival(){return {...exteriorSchool().entry,yaw:Math.PI}}
