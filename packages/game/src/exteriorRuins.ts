import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
export type StoneCourt=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;upper:number
}>

// Fit an original two-level stone cloister between the existing road bend
// and the rising southern slope. All extents and routes are authored here.
const marker=exteriorAnchors('sanhok').find(a=>a.name==='Ruins')!
const centre={x:marker.east+30,z:marker.south+8}
export const exteriorRuinsArea:Bounds={...centre,w:74,d:58}

function buildCourt():StoneCourt{
  const {x,z}=centre
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  // 0.25 m sampling of the existing 48 x 36 m terrace: 6.29–8.29 m.
  const base=8.6,upper=base+3.7,soffit=upper-.42
  const grade=(i:number,j:number)=>exteriorHeight('sanhok',x+i,z+j)
  function stone(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    const group=kind==='foundation'||kind==='floor'||kind==='roof'?floors:walls
    group.push({kind,x:x+(l+r)*.5,y:(lo+hi)*.5,z:z+(n+s)*.5,w:r-l,h:hi-lo,d:s-n})
  }
  function pier(i:number,j:number,lo:number,hi:number,size=.92){
    const q=size*.5
    stone('column',i-q,i+q,j-q,j+q,lo+.27,hi-.28)
    stone('sill',i-q-.13,i+q+.13,j-q-.13,j+q+.13,lo,lo+.27)
    stone('lintel',i-q-.15,i+q+.15,j-q-.15,j+q+.15,hi-.28,hi)
  }
  stone('foundation',-24,24,-18,18,5.78,base)
  stairs.push(
    {x:x-27,z,w:6,d:5.2,low:grade(-30,0)+.025,high:base,up:'x'},
    {x,z:z-21,w:4.4,d:6,low:grade(0,-24)+.025,high:base,up:'z'},
    {x:x+26,z:z-4,w:4,d:3.4,low:grade(28,-4)+.025,high:base,up:'-x'},
  )

  // The inner ring is under open sky. A second, outdoor circuit passes
  // BETWEEN the outer piers and the surviving fragments of the boundary.
  for(const [i,len,h] of [[-22,3,1.85],[-16,8,1.12],[-8,5,.55],[6,5,1.31],[14,9,.78],[21,4,1.69]]){
    stone('wall',i-len/2,i+len/2,-18,-17.33,base,base+h)
    stone('wall',-i-len/2,-i+len/2,17.25,18,base,base+2.45-h)
  }
  for(const [i,j,len,h] of [[-23.6,-12,9,1.08],[-23.6,-5.4,3,1.72],[-23.6,8,10,1.51],
    [-23.6,15,2.5,.64],[23.6,-12.4,8,1.56],[23.6,1,6,.70],[23.6,10,10,1.38]]){
    stone('wall',i-.4,i+.4,j-len*.5,j+len*.5,base,base+h)
  }
  // Deep western threshold with lintels of diminishing span. Keep a real
  // opening beneath each corbel rather than a painted arch on a solid wall.
  for(const side of [-1,1]){
    pier(-22.62,side*3.05,base,base+2.97,1.10)
    stone('lintel',-23.32,-21.92,side*2.59-.87,side*2.59+.87,base+2.97,base+3.26)
  }
  stone('lintel',-23.5,-21.74,-3.72,3.72,base+3.26,base+3.69)
  stone('lintel',-23.29,-21.95,-3.35,3.35,base+3.69,base+4.02)

  const gallery=(l:number,r:number,n:number,s:number)=>stone('floor',l,r,n,s,soffit,upper)
  gallery(-8,8,-15,-7)
  gallery(-8,8,7,15)
  for(const side of [-1,1]){
    // Offset, opposing wells leave a through route on the ground floor.
    const i=side*13,l=side<0?-19:8,r=side<0?-8:19
    const n=side<0?-11.5:3.5,s=n+8
    gallery(l,i-1.5,-15,15);gallery(i+1.5,r,-15,15)
    gallery(i-1.5,i+1.5,-15,n);gallery(i-1.5,i+1.5,s,15)
    stairs.push({x:x+i,z:z+(n+s)*.5,w:3,d:8,low:base,high:upper,up:side<0?'-z':'z'})
    for(const k of [i-1.65,i+1.65])stone('rail',k-.15,k+.15,n,s,upper,upper+.87)
    const lip=side*3.35
    stone('rail',i-1.8,i+1.8,lip-.15,lip+.15,upper,upper+.87)
    for(const j of [-14.33,-9.4,-6.3,2.75,8.15,14.33]){
      pier(side*18.35,j,base,soffit)
      pier(side*8.65,j,base,soffit)
    }
    // Broken outer wall panels stop short of the west and east passages.
    const q=side*18.35
    for(const [a,b,h] of [[-13.74,-10,2.48],[-8.8,-6.9,1.20],[3.35,7.55,1.86],[8.75,13.73,3.28]])
      stone('wall',q-.36,q+.36,a,b,base,base+h)
    for(const k of [-14.33,-7.66,7.66,14.33])pier(side*3.65,k,base,soffit,1.08)
    for(const k of [side*7.66,side*14.33]){
      stone('lintel',-8.07,8.07,k-.29,k+.29,soffit-.4,soffit)
    }
    // Low retaining walls on the upper walk, with collapsed ends.
    for(const [a,b,h] of [[-14.96,-9.8,.72],[-9.8,-6.3,1.08],[-6.3,-2.25,.63],[2.75,11.7,.86],[11.7,14.9,1.35]]){
      const rim=side*18.73
      stone('rail',rim-.27,rim+.27,a,b,upper,upper+h)
    }
    const edge=side*8.24
    stone('rail',edge-.24,edge+.24,-7,7,upper,upper+.88)
  }

  // Downstairs, twin votive basins break up the broad light well.
  for(const [i,j] of [[-4.8,3.65],[4.1,-3.35]]){
    stone('sill',i-1.65,i+1.65,j-1.36,j+1.36,base,base+.34)
    stone('partition',i-1.36,i+1.36,j-1.08,j+1.08,base+.34,base+.85)
    stone('sill',i-.87,i+.87,j-.66,j+.66,base+.85,base+1.12)
  }

  // Upper return: a corbelled southern roof survives in two sections.
  // The missing bay is a real slot for daylight. The northern span stays
  // open except for a single narrower canopy at its eastern end.
  function canopy(l:number,r:number,j:number){
    const spring=upper+2.57
    for(const side of [-1,1]){
      const edge=j+side*3.31
      for(const i of [l+.65,r-.65])pier(i,edge,upper,spring)
      for(let k=0;k<3;k++){
        const q=edge-side*k*.69
        stone('lintel',l,r,q-.67,q+.67,spring+k*.34,spring+(k+1)*.34)
      }
    }
    stone('roof',l,r,j-2.37,j+2.37,spring+1.02,spring+1.45)
  }
  canopy(-10.35,-1.55,11)
  canopy(1.15,10.6,11)
  canopy(-4.2,8.75,-11)
  stone('rail',-8,8,-7.48,-7,upper,upper+.81)
  stone('rail',-8,8,7,7.48,upper,upper+.81)
  for(const [j,a,b,h] of [[-14.72,-18.46,-9.4,.83],[-14.72,-9.4,-4.8,1.23],
    [-14.72,9.4,18.46,.72],[14.72,-18.46,-11.1,1.16],[14.72,11.2,18.46,.62]])
    stone('wall',a,b,j-.28,j+.28,upper,upper+h)

  return {centre,base,upper,walls,floors,stairs,bounds:{x:x-1,z:z-3,w:58,d:42},entry:{x:x-34,z}}
}

let court:StoneCourt|undefined
export function exteriorRuins():StoneCourt{return court??=buildCourt()}
export function exteriorRuinsArrival(){return {...exteriorRuins().entry,yaw:Math.PI/2}}
