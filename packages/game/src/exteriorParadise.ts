import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Opening=readonly [at:number,width:number,sill?:number]
export type ParadiseResort=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;upper:number
}>

// The marker sits at a road fork. Use the dry, low-gradient bench on its
// southwest side instead of grading a hillside flat or covering the road.
// This is an original courtyard and suite plan; footage informs the contrast
// between stone thresholds, an open planted court and raised wooden galleries.
const marker=exteriorAnchors('sanhok').find(a=>a.name==='Paradise Resort')!
const centre={x:marker.east-65,z:marker.south+74}
export const exteriorParadiseArea:Bounds={...centre,w:80,d:80}

function buildResort():ParadiseResort{
  const {x,z}=centre
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  // Sub-metre survey of the 54 x 43 m pad: 10.2–13.2 m. The lower
  // courses extend below grade so the downhill corners have no air gap.
  const base=13.48,upper=base+3.6,thick=.24,wing=upper+3.47,south=upper+3.93
  const ground=(i:number,j:number)=>exteriorHeight('sanhok',x+i,z+j)
  function box(group:CampHallBox[],kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r>l&&s>n&&hi>lo)group.push({kind,x:x+(l+r)/2,z:z+(n+s)/2,y:(lo+hi)/2,w:r-l,d:s-n,h:hi-lo})
  }
  function slab(kind:Kind,l:number,r:number,n:number,s:number,top:number,h=thick){
    box(floors,kind,l,r,n,s,top-h,top)
  }
  // Openings cut the physical walls; a zero sill is a walk-through door.
  function face(axis:'x'|'z',at:number,start:number,end:number,lo:number,hi:number,
      openings:readonly Opening[],kind:Kind='wall',width=.24){
    const panel=(a:number,b:number,bottom:number,top:number,material:Kind)=>{
      const l=at-width*.5,r=at+width*.5
      if(axis==='x')box(walls,material,a,b,l,r,bottom,top)
      else box(walls,material,l,r,a,b,bottom,top)
    }
    let last=start
    for(const [mid,span,sill=0] of openings){
      const a=mid-span*.5,b=mid+span*.5
      panel(last,a,lo,hi,kind)
      panel(a,b,lo,lo+sill,'sill')
      panel(a,b,lo+(sill?2.28:2.57),hi,'lintel')
      last=b
    }
    panel(last,end,lo,hi,kind)
  }
  function post(i:number,j:number,lo:number,hi:number,size=.48){
    box(walls,'column',i-size/2,i+size/2,j-size/2,j+size/2,lo,hi)
  }
  slab('foundation',-27,27,-21.5,21.5,base,base-9.6)
  stairs.push(
    {x,z:z-25.5,w:7.2,d:8,low:ground(0,-29.5)+.035,high:base,up:'z'},
    {x,z:z+23.5,w:4.6,d:4,low:ground(0,25.5)+.035,high:base,up:'-z'},
    {x:x-30,z:z+8,w:6,d:3.6,low:ground(-33,8)+.035,high:base,up:'x'},
  )

  // Lower, open-sided gatehouse; the central path is continuous all the
  // way from the wide north stair to the garden stair on the south.
  const gate=base+4.52
  slab('roof',-10,10,-22.25,-12.35,gate)
  for(const i of [-8.85,-3.87,3.87,8.85]){
    for(const j of [-20.68,-13.7])post(i,j,base,gate-thick,.68)
    box(walls,'lintel',i-.24,i+.24,-21.4,-13,gate-.62,gate-thick)
  }
  for(const sign of [-1,1]){
    const u=sign*6.36
    box(walls,'partition',u-1.84,u+1.84,-20.88,-20.48,base,base+.73)
    box(walls,'sill',u-.85,u+.85,-17.94,-16.24,base,base+.72)
  }

  // Side galleries flank the open court. The west stair ascends south,
  // the east one north; both have their own well and a clear landing.
  for(const sign of [-1,1]){
    const left=sign<0?-27:10,right=sign<0?-10:27,c=sign*13,hw=1.36
    slab('floor',left,c-hw,-21.5,13,upper)
    slab('floor',c+hw,right,-21.5,13,upper)
    slab('floor',c-hw,c+hw,-21.5,-4,upper)
    slab('floor',c-hw,c+hw,4,13,upper)
    slab('roof',sign<0?-27.7:10,sign<0?-10:27.7,-22.25,13,wing)
    stairs.push({x:x+c,z,w:hw*2,d:8,low:base,high:upper,up:sign<0?'z':'-z'})
    for(const i of [c-hw-.08,c+hw+.08])
      box(walls,'rail',i-.08,i+.08,-4,4,upper,upper+.92)
    const lip=sign*4.08
    box(walls,'rail',c-hw-.16,c+hw+.16,lip-.08,lip+.08,upper,upper+.92)

    for(const level of [base,upper]){
      const top=(level===base?upper:wing)-thick
      const window=1.02
      for(const j of [-20.86,-13.4,-10.6,-5.4,0,5.4,10.6])
        post(sign*10.33,j,level,top)
      box(walls,'lintel',sign*10.33-.15,sign*10.33+.15,-21.45,13,top-.34,top)
      // The western garden stair passes through a ground-floor breezeway.
      const garden=sign<0&&level===base
      face('z',sign*26.88,-21.26,13,level,top,
        [[-17.3,3,window],[-11.6,2.6,window],[-5.2,3,window],[1.4,2.6,window],[8,3.2,garden?0:window]])
      face('z',sign*17.95,-21.26,13,level,top,
        [[-16,2.35],[-11.6,2.25,window],[-6,2.4],[1.5,2.1,window],[8,2.65]],'partition')
      const a=sign<0?-26.76:18.07,b=sign<0?-18.07:26.76
      for(const j of [-9.25,3.75])
        face('x',j,a,b,level,top,[[sign*22.5,2.1]],'partition')
      face('x',-21.38,left,right,level,top,sign<0?
        [[-22.5,2.8,window],[-14,3.75,window]]:[[14,3.75,window],[22.5,2.8,window]])
    }
    box(walls,'rail',sign*10.33-.09,sign*10.33+.09,-21.26,13,upper,upper+.92)
    for(const j of [-3.65,4.24]){
      const i=sign*(j<0?5.58:6.6)
      box(walls,'sill',i-1.45,i+1.45,j-1.32,j+1.32,base,base+.63)
    }
  }

  // A taller return pavilion links both wooden gallery walks. Its
  // recessed lounge is divided into two bays with a through doorway.
  slab('floor',-27,27,13,21.5,upper)
  slab('roof',-27.7,27.7,13,22.25,south)
  for(const level of [base,upper]){
    const top=(level===base?upper:south)-thick
    for(const i of [-14.5,-10.33,-5.2,5.2,10.33,14.5])post(i,13.34,level,top)
    box(walls,'lintel',-17.9,17.9,13.19,13.49,top-.34,top)
    for(const sign of [-1,1]){
      face('z',sign*26.88,13,21.26,level,top,[[17.4,2.8,1.04]])
      face('z',sign*17.95,13,21.26,level,top,[[15.35,2.34]],'partition')
    }
    face('x',17.04,-17.83,17.83,level,top,[[-12,3.8],[-6.2,3.1,1],[0,4.8],[6.2,3.1,1],[12,3.8]],'partition')
    face('x',21.38,-27,27,level,top,[[-22,3,1],[-13.7,3,1],[-7,3,1],[0,4,level===base?0:1],[7,3,1],[13.7,3,1],[22,3,1]])
  }
  box(walls,'rail',-10.24,10.24,13.25,13.43,upper,upper+.92)
  const bounds={x:x-2.65,z:z-2,w:60.7,d:55}
  return {centre,base,upper,walls,floors,stairs,bounds,entry:{x,z:z-34}}
}

let resort:ParadiseResort|undefined
export function exteriorParadise():ParadiseResort{return resort??=buildResort()}
export function exteriorParadiseArrival(){return {...exteriorParadise().entry,yaw:Math.PI}}

// The renderer and explorer share the same four-plane cap. The ridge joins
// (-a,-c) to (+a,+c) relative to the roof centre, h above the eave.
export function exteriorParadiseRoofShape(b:Pick<CampHallBox,'w'|'d'>){
  const w=b.w/2,d=b.d/2
  return {h:Math.min(3.8,Math.min(w,d)*.59),a:w>=d?w-d*.86:0,c:w>=d?0:d-w*.86}
}
// The walker's broad phase already identifies the slab. Clamp its narrow
// foot-radius overlap to the eave instead of sampling an adjacent pavilion.
export function exteriorParadiseRoofHeight(b:CampHallBox,x:number,z:number){
  const {h,a,c}=exteriorParadiseRoofShape(b)
  const w=b.w/2,d=b.d/2,dx=w-Math.abs(x-b.x),dz=d-Math.abs(z-b.z)
  return b.y+b.h/2+h*Math.max(0,Math.min(1,dx/(w-a),dz/(d-c)))
}
