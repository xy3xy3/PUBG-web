import {exteriorAnchors} from './exteriorAnchors.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Cut=readonly [left:number,right:number,north:number,south:number,feather:number,
  floor:(x:number,z:number)=>number]

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Cave')!
export const exteriorCaveCentre:Point={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:x+marker.east,z:z+marker.south})
export const exteriorCaveArea:Bounds={...at(8,10),w:90,d:92}
export const exteriorCavePool:Bounds&Readonly<{level:number}>={...at(.85,9.65),w:13.3,d:11.3,level:9.05}
export const exteriorCaveSky:Bounds={...at(.5,9.5),w:15.8,d:16}

const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const ease=(a:number,b:number,y:number)=>{const t=clamp((y-a)/(b-a));return t*t*(3-2*t)}
const within=(q:Bounds,x:number,z:number)=>Math.abs(x-q.x)<=q.w*.5&&Math.abs(z-q.z)<=q.d*.5
export const inExteriorCave=(x:number,z:number)=>within(exteriorCaveArea,x,z)

/** Local rain-fed basin. It has no link to the ocean or the other sites. */
export function exteriorCavePoolLevel(x:number,z:number){
  if(within(exteriorCavePool,x,z))return exteriorCavePool.level
}

const cuts:readonly Cut[]=[
  [5.8,43,-29.25,-14.75,4.6,x=>9.30-.95*clamp((x-9)/34)],
  [1.2,16.8,-23,12.5,4.6,(_,z)=>9.29+.19*clamp((z+22)/32)],
  [-18.5,14.8,-5.2,19,4.5,()=>9.51],
  [-18.5,-5.5,5,48,4.8,(_,z)=>9.49+3.80*clamp((z-22)/26)],
]

/** The ground mesh and the explorer read one floor. The rock cap is a
 * different solid; do not raise the heightfield back over the lower route. */
export function exteriorCaveProfile(x:number,z:number,ground:number,roadDistance:number){
  if(ground<=0||!inExteriorCave(x,z)||roadDistance<=13.5)return ground
  const u=x-marker.east,v=z-marker.south,protect=ease(13.5,19,roadDistance)
  let level=ground
  for(const [l,r,n,s,feather,floor] of cuts){
    const edge=Math.hypot(Math.max(0,l-u,u-r),Math.max(0,n-v,v-s))
    if(edge>=feather)continue
    const blend=protect*(1-ease(0,feather,edge))
    level=Math.min(level,ground+blend*(Math.min(ground,floor(u,v))-ground))
  }
  if(within(exteriorCavePool,x,z)){
    const margin=Math.min(exteriorCavePool.w/2-Math.abs(x-exteriorCavePool.x),
      exteriorCavePool.d/2-Math.abs(z-exteriorCavePool.z))
    // Keep the actual waterline inside the stone rim; the deepest pocket
    // is on the central shaft side, not at either bank stair.
    const channel=7.67+.18*(.5+.5*Math.sin(u*.28+v*.34))
    level+=ease(0,1.6,margin)*(Math.min(level,channel)-level)
  }
  return level
}
