import type {Box} from '@rift/game'

// Match the direct light in Landscape. The same projection is also used for
// hills so a row of trees and a ridge never cast in opposite directions.
export const islandLight=[-78,79,-44] as const
const dx=-islandLight[0]/islandLight[1],dz=-islandLight[2]/islandLight[1]

// Ocean reads depths from bytes 0..127 of the existing surface R channel.
// Above water it only needs a zero depth: reuse 128..255 for far-field shade.
// The Float32 height grid is temporary; it never leaves the CPU.
export function bakeIslandShade(data:Uint8Array,heights:Float32Array,n:number,step:number,boxes:readonly Box[]){
  const offsets=[5,11,20,34,50].map(h=>({
    x:Math.round(dx*h/step),z:Math.round(dz*h/step),h,
  }))
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const i=z*n+x,y=heights[i]
    if(y<0)continue
    let cover=0
    for(const off of offsets){
      if(x<off.x||z<off.z)continue
      const rise=heights[(z-off.z)*n+x-off.x]-y
      // Broad penumbra on the lee side of the hill, not a hard contour.
      cover=Math.max(cover,Math.min(1,(rise-.56*off.h)/(.54*off.h)))
    }
    data[4*i]=128+Math.round(100*cover)
  }

  for(const b of boxes){
    const tree=b.kind==='pine',stone=b.kind==='rock'
    if(!tree&&!stone&&b.kind!=='roof')continue
    const height=b.y+b.h
    const x0=b.x/step+n/2-.5,z0=b.z/step+n/2-.5
    const base=heights[Math.min(n-1,Math.max(0,Math.round(z0)))*n+Math.min(n-1,Math.max(0,Math.round(x0)))]
    const reach=Math.min(36,Math.max(0,height-base)+3)/step
    const w=(tree?b.h*.24:b.w*.5)/step,d=(tree?b.h*.24:b.d*.5)/step
    const xEnd=Math.min(n-1,Math.ceil(x0+w+dx*reach+1)),zEnd=Math.min(n-1,Math.ceil(z0+d+dz*reach+1))
    for(let z=Math.max(0,Math.floor(z0-d-1));z<=zEnd;z++){
      for(let x=Math.max(0,Math.floor(x0-w-1));x<=xEnd;x++){
        const i=z*n+x
        const y=heights[i]
        if(y<=0||y>=height)continue
        const u=x-x0,v=z-z0,extent=Math.min(reach,(height-y)/step)
        let shade:number
        if(tree||stone){
          // The centre of a crown is elevated. A soft, stretched footprint
          // keeps trunks readable from the air even at 1–2 m per texel.
          const t=Math.max(tree?extent*.45:0, Math.min(extent*.82,(u*dx+v*dz)/(dx*dx+dz*dz)))
          const ax=(u-dx*t)/(w+.65),az=(v-dz*t)/(d+.65)
          shade=Math.min(1,1.33-ax*ax-az*az)*(tree?.86:.74)
        }else{
          // Intersect the backwards light ray with the rectangular eaves.
          // Keep a single-texel soft edge when projected roofs overlap.
          const entry=Math.max(0,(u-w)/dx,(v-d)/dz)
          const exit=Math.min(extent,(u+w)/dx,(v+d)/dz)
          shade=Math.min(1,.56+(exit-entry)*.48)
        }
        if(shade>0)data[4*i]=Math.max(data[4*i],128+Math.round(127*shade))
      }
    }
  }
}
