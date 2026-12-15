import {exteriorAnchors} from './exteriorAnchors.js'
import type {CampHallBox} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>

const anchor=exteriorAnchors('sanhok').find(a=>a.name==='Bootcamp')!
export const exteriorBootcampCentre={x:anchor.east,z:anchor.south} as const
export const bootcampAt=(x:number,z:number):Point=>({x:anchor.east+x,z:anchor.south+z})
export const bootcampRect=(l:number,r:number,n:number,s:number):Bounds=>({...bootcampAt((l+r)*.5,(n+s)*.5),w:r-l,d:s-n})
const outline=(p:readonly (readonly [number,number])[])=>p.map(([x,z])=>bootcampAt(x,z))

// Original projection beside the existing west channel. Slender roads and
// sheds are allowed to vary with this prototype's terrain, never the pin.
export const exteriorBootcampArea=bootcampRect(-158,163,-166,277)
const mainPad=outline([[-91,-23],[100,-23],[102,115],[42,117],[41.5,158],[-88.4,159],[-91,138]])
const northPad=outline([[-54,-98],[65.9,-98],[66.3,-153],[15,-156],[-10.4,-147.4],[-55.9,-122.3]])
const greenNotch=outline([[43,119],[104,116],[111,146],[89,164],[43,166]])
const courtyard=outline([[4.4,45.48],[31.2,45.48],[30.9,63.92],[4.4,63.92]])
const paving=[
  bootcampRect(-90,101,-22,114),bootcampRect(-89,40.7,113.9,158),
  bootcampRect(-52.7,64.8,-127,-99.1),bootcampRect(15,65.2,-153,-125.5),
  bootcampRect(-47,23,-83,-57),bootcampRect(63.8,97,47.9,61.4),
]
const clearings=[
  ...paving,bootcampRect(140,159,-116,-76),bootcampRect(137,159,-36,23),
  bootcampRect(-.8,24,161,198),bootcampRect(-126,-73,239,271),
]
const compoundWalk=[
  bootcampAt(-41.8,57.55),bootcampAt(-42.9,45.1),bootcampAt(-42.8,28.65),bootcampAt(-40.75,20.5),
  bootcampAt(-20.8,20.5),bootcampAt(9,19.55),bootcampAt(32,19.55),bootcampAt(35,24.5),bootcampAt(34.8,37.5),
  bootcampAt(34.8,56.7),bootcampAt(12.6,56.7),
  bootcampAt(34.8,56.7),bootcampAt(34.9,84.93),bootcampAt(-16.0,87.42),bootcampAt(-48.2,86.65),bootcampAt(-48.2,57.55),bootcampAt(-41.8,57.55),
]
const plan=Object.freeze({centre:exteriorBootcampCentre,bounds:exteriorBootcampArea,mainPad,northPad,greenNotch,courtyard,paving,clearings,
  waypoints:compoundWalk,focus:bootcampAt(5.15,53.4)})
export function exteriorBootcampLayout(){return plan}


// Shared raised floor keeps the walking surface continuous. On hillside pads
// a thin slab and terrain-contact supports avoid rendering a tall solid block.
// Sampling only drives authored footings; terrain itself is never rewritten.
export function bootcampFooting(bounds:Bounds,top:number,low:number,
    ground:(x:number,z:number)=>number):Readonly<{slabs:CampHallBox[];piers:CampHallBox[]}>{
  const {x,z,w,d}=bounds
  const pier:boolean=top-low>2.03
  const bottom=pier?top-.46:low-.38
  const slabs:CampHallBox[]=[{...bounds,y:(top+bottom)/2,h:top-bottom,kind:'foundation'}]
  const piers:CampHallBox[]=[]
  if(!pier)return {slabs,piers}
  const rows=Math.max(2,Math.ceil(d/7.2)+1),cols=Math.max(2,Math.ceil(w/7.2)+1)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const cx=x-w*.5+.61+(w-1.22)*i/(cols-1),cz=z-d*.5+.61+(d-1.22)*j/(rows-1)
    let base=Infinity
    for(const dx of [-.45,.45])for(const dz of [-.45,.45])base=Math.min(base,ground(cx+dx,cz+dz))
    const h=bottom-base+.24
    if(h>.245)piers.push({kind:'column',x:cx,z:cz,y:bottom-h/2,w:.90,d:.90,h})
  }
  return {slabs,piers}
}
