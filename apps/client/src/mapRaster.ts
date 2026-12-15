import {isBrMap,type MapId} from '@rift/game'

// Only the cached overview has a pixel budget. Tactical zoom, markers and
// camera coordinates remain in metres and use the full playable radius.
export function mapRaster(map:MapId,radius:number){
  const density=isBrMap(map)?1:map==='training'?2:4
  const size=Math.min(960,Math.ceil(2*radius*density))
  const pixelsPerMetre=size/(2*radius)
  // At lower densities a narrow road could fall entirely between samples.
  // Paint at least half a texel diagonal either side of the road centreline.
  const roadRadius=Math.max(2,Math.SQRT1_2/pixelsPerMetre)
  return {size,pixelsPerMetre,roadRadius}
}
