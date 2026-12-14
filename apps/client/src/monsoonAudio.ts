import {ground,solids,type State,type Vec} from '@rift/game'

export type MonsoonWater={near:number;open:number}
const directions=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]]
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const overhead=new Set(['roof','deck','resortEave','poi-thatch','poi-planks','bridge','poi-concrete'])
/** Check the actual overhead footprint. A house wall beside the listener
 * and a floor below them are not cover. A walkable deck can be cover. */
export function monsoonShelter(s:State,{x,y,z}:Vec){
  return solids(s,x,z,0).some(b=>overhead.has(b.kind)&&b.w>=2&&b.d>=2&&
    b.y>y+.12&&b.y-y<8&&Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2)
}

/** Water proximity uses local terrain rather than the listener's altitude.
 * A dry dip inland, or a cliff high above the sea, doesn't sound like surf. */
export function monsoonWater(x:number,z:number):MonsoonWater{
  let nearest=Infinity,broad=0
  for(const [u,v] of directions){
    for(const r of [7,15,26]){
      if(ground('sanhok',x+r*u,z+r*v)<-.55){nearest=Math.min(nearest,r);break}
    }
    if(ground('sanhok',x+43*u,z+43*v)<-1&&ground('sanhok',x+64*u,z+64*v)<-1)broad++
  }
  return {near:clamp((32-nearest)/26),open:clamp(broad/4)}
}

type MixInput={cover:boolean;water:MonsoonWater;y:number;rain:number;active:boolean;immersed:boolean;insideVehicle:boolean}
export function monsoonAmbience({cover,water,y,rain,active,immersed,insideVehicle}:MixInput){
  if(!active)return {forest:0,stream:0,surf:0,rain:0,rainCutoff:5600,chirps:0}
  const outside=cover?.26:insideVehicle?.39:1
  const soak=clamp(rain), bank=water.near*clamp((16-y)/13)*outside
  if(immersed)return {forest:0,stream:0,surf:.13,rain:0,rainCutoff:900,chirps:0}
  return {forest:(.013+bank*.002)*outside*(1-.65*soak),
    stream:.027*bank*(1-water.open),surf:.045*bank*water.open,
    rain:soak*(cover?.016:insideVehicle?.018:.041),rainCutoff:cover?1200:insideVehicle?1800:5600,
    chirps:(cover||insideVehicle?0:1)*clamp(1-bank*.9)*(1-soak*.9)}
}
