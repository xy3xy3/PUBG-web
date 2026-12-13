import * as T from 'three'
import type {Building,Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'
import type {Batch} from './geometry.js'
import type {roofProfile} from './homes.js'
import {awning,gable} from './havenKit.js'

export const shopPaint={base:0xf4d097,roof:0x4a7875,accent:0x17635e}
const cream=0xffe8b9
// Anchor by plot, not generation order. This is the north-west cottage
// facing the Haven road; no training or other map ever uses this skin.
export const havenShop=(b:Building)=>b.home==='cottage'&&b.x===-207&&b.z===-203&&b.front===1

// The CC0 modules use hard edges and palette UVs. Reconstruct flat normals
// after fitting to the solids and merge into the existing district batches.
type Point=[number,number,number]
function stamp(batch:Batch,tint:number,points:Point[],indices:readonly number[],x:number,y:number,z:number){
  const shape=new T.BufferGeometry()
  const vertices=indices.flatMap(i=>points[i])
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  shape.setAttribute('uv',new T.Float32BufferAttribute(indices.flatMap(i=>{
    const [u,v,w]=points[i]
    return [u+w,v+w]
  }),2))
  shape.computeVertexNormals()
  batch.part(shape,tint,x,y,z)
  shape.dispose()
}

export function shopRoof(b:Building,site:DistrictBatch,p:NonNullable<ReturnType<typeof roofProfile>>){
  // Map the module's eave and slope to the stepped support profile. The
  // uncut peak fits under a flat ridge whose top is exactly the last tread.
  const {edge,rise,run,ridge,width,half,cap}=p
  const scale=rise*half/run/(.5188-.0527)
  const points=gable.points.map(([u,v,w]):Point=>[w*(width-.012),(v-.0527)*scale,-u*half/.5456])
  const {x,z}=b,m=site.trim
  stamp(site.surfaces.get('tiles'),shopPaint.roof,points,gable.tiles,x,edge,z)
  stamp(site.surfaces.get('stucco'),shopPaint.base,points,gable.ends,x,edge,z)
  stamp(m,0x3d514d,points,gable.soffit,x,edge,z)
  stamp(m,cream,points,gable.verge,x,edge,z)
  const top=b.parts.filter(part=>part.kind==='roofSlope').at(-1)!
  m.box(shopPaint.accent,x,ridge,z,width,top.h,cap)
}

export function shopAwning(b:Building,sill:Box,site:DistrictBatch){
  const width=sill.w+.54
  // Thin the source's solid rear block to a fixing strip. Only the high
  // lintel is dressed: no pane, beam or support in the window opening.
  const points=awning.points.map(([x,y,z]):Point=>[
    x*width,y*1.82,z<.5?.13:.22+(z-.5)*1.2
  ])
  const {x,z}=sill,y=b.y+b.h-.555
  const m=site.trim
  stamp(m,cream,points,awning.cream,x,y,z)
  stamp(m,shopPaint.accent,points,awning.accent,x,y,z)
  // Only the fabric silhouette belongs in the long-distance shadow batch.
  stamp(site.fittings,0x423e36,points,awning.frame,x,y,z)
  for(let i=-2;i<=2;i++)site.fittings.box(i%2?shopPaint.accent:cream,x+i*width/5,y-.047,z+.475,width/5,.12,.03)
}
