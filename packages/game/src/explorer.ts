import type {BrMap} from './types.js'
import {settleBuilding,walkBuilding} from './exteriorWalk.js'
import {exteriorBlueprint} from './exteriorBlueprint.js'
import {exteriorCaveWater} from './exteriorCave.js'
import {exteriorHeight,exteriorQuarryAccess,exteriorQuarryPonds,exteriorQuarryWater,exteriorSurface} from './exteriorElevation.js'

// This is an offline survey camera, never a match Player or a network packet.
// x runs east, z runs south. y is the eye (not feet), in simulation metres.
export type ExplorerState={
  readonly map:BrMap; readonly radius:number
  x:number; y:number; z:number; yaw:number; pitch:number
  flying:boolean; grounded:boolean; vy:number
}
export type ExplorerInput={
  forward?:number; right?:number; up?:number; fast?:boolean
  /** Edge-triggered; do not repeat on each rendered frame. */
  toggleFlight?:boolean; jump?:boolean
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const axis=(v=0)=>Number.isFinite(v)?clamp(v,-1,1):0
const eye=1.65,waterEye=.65,ceiling=1200,stepHeight=.45
// Both inland pools have local water planes. Keep sea level at zero and
// use the same footprint as the visible water, including under the boards.
const waterLevel=(map:BrMap,x:number,z:number)=>map==='sanhok'
  ?exteriorCaveWater(x,z)??exteriorQuarryWater(map,x,z)??0:0

// Start looking across a channel, not at a flat patch of the grid origin.
// Keep the crossing close to the horizontal centre even in a portrait view.
const approach={
  br:{x:-950,z:1410,y:170,yaw:2.02,pitch:-.42},
  sanhok:{x:-536,z:680,y:95,yaw:.82,pitch:-.33}
}
/** Start on the dry northern haul track, looking into the excavation. */
export function exteriorQuarryArrival(){
  const {x,z}=exteriorQuarryAccess[0][0],pond=exteriorQuarryPonds[0]
  return {x,z,yaw:Math.atan2(pond.x-x,z-pond.z)}
}

export function createExplorer(map:BrMap):ExplorerState{
  const radius=exteriorBlueprint[map].extent/2
  const s={map,radius,...approach[map],flying:true,grounded:false,vy:0}
  s.y=Math.max(s.y,exteriorSurface(map,s.x,s.z)+eye)
  return s
}

/** Place above a survey point. Zero height starts on foot or at the waterline. */
export function placeExplorer(s:ExplorerState,x:number,z:number,height=90){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(height))return
  s.x=clamp(x,-s.radius,s.radius)
  s.z=clamp(z,-s.radius,s.radius)
  const surface=exteriorSurface(s.map,s.x,s.z)
  const water=waterLevel(s.map,s.x,s.z),float=water+waterEye
  s.flying=height>0
  s.grounded=!s.flying&&surface+eye>float
  s.vy=0
  s.y=s.flying?clamp(Math.max(water,surface)+height,Math.max(surface+eye,float),ceiling)
    :Math.max(surface+eye,float)
  if(!s.flying)settleBuilding(s,eye,stepHeight)
}

export function stepExplorer(s:ExplorerState,input:ExplorerInput,dtSeconds:number){
  if(!(dtSeconds>0&&Number.isFinite(dtSeconds)))return
  s.pitch=Number.isFinite(s.pitch)?clamp(s.pitch,-1.55,1.55):0
  if(!Number.isFinite(s.yaw))s.yaw=0
  if(input.toggleFlight){
    s.flying=!s.flying
    s.vy=0
    s.grounded=false
    if(!s.flying)settleBuilding(s,eye,stepHeight)
  }
  if(input.jump&&s.grounded&&!s.flying){
    s.vy=5.2
    s.grounded=false
  }
  // Walk and fly horizontally independently of look pitch. Keep analog
  // magnitude, without adding speed for diagonal keys or a second touch.
  const forward=axis(input.forward),right=axis(input.right)
  const norm=Math.max(1,Math.hypot(forward,right))
  const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw)
  const dx=(right*cos+forward*sin)/norm,dz=(right*sin-forward*cos)/norm
  // Bound tab-resume displacement; split long frames before sampling relief.
  const dt=Math.min(.25,dtSeconds),n=Math.ceil(dt*60),h=dt/n
  let float=waterLevel(s.map,s.x,s.z)+waterEye
  for(let i=0;i<n;i++){
    const afloat=!s.flying&&!s.grounded&&s.y<=float
    const speed=s.flying?(input.fast?120:38):afloat?(input.fast?4.5:2.8):(input.fast?7.5:4.5)
    const x=clamp(s.x+dx*speed*h,-s.radius,s.radius)
    const z=clamp(s.z+dz*speed*h,-s.radius,s.radius)
    const hall=s.flying?undefined:walkBuilding(s,x,z,eye,stepHeight)
    const nx=hall?.x??x,nz=hall?.z??z
    if(nx!==s.x||nz!==s.z)float=waterLevel(s.map,nx,nz)+waterEye
    s.x=nx;s.z=nz
    // A bridge has two traversable layers. A swimmer entering from the
    // side stays below it, but a walker arriving from either bank stays on it.
    const top=exteriorSurface(s.map,s.x,s.z)
    const below=!s.flying&&top+eye>s.y+stepHeight
    const floor=Math.max(float,hall?.floor??-Infinity,(below?exteriorHeight(s.map,s.x,s.z):top)+eye)
    if(s.flying){
      s.y=clamp(s.y+axis(input.up)*(input.fast?70:22)*h,floor,ceiling)
    }else{
      s.vy=Math.max(-42,s.vy-16*h)
      s.y+=s.vy*h
      if(hall&&s.y>hall.ceiling){s.y=hall.ceiling;s.vy=0}
      if(s.grounded&&s.y-floor>stepHeight)s.grounded=false
      if(s.grounded||s.y<=floor){
        s.y=floor
        s.grounded=floor>float
        s.vy=0
      }
    }
  }
}
