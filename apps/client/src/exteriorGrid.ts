import * as T from 'three'
import {exteriorBlueprint,exteriorTile,exteriorTileSize as side} from '@rift/game'

export type Island=keyof typeof exteriorBlueprint
export type Detail=0|1|2
export type TilePlan={key:number,column:number,row:number,lod:Detail,distance:number}
type Samples=ReturnType<typeof exteriorTile>
export const farLod=3
const coarse=64>>farLod

// Only retarget on crossing a small snapped cell. A small release band keeps
// the cache stable when hovering on a resolution boundary.
export function planTiles(map:Island,x:number,z:number,resident:ReadonlyMap<number,{lod:Detail}>){
  const count=exteriorBlueprint[map].extent/side
  const cx=count/2+x/side,cz=count/2+z/side
  const plan:TilePlan[]=[]
  for(let row=Math.max(0,Math.floor(cz)-6);row<=Math.min(count-1,Math.floor(cz)+6);row++){
    for(let column=Math.max(0,Math.floor(cx)-6);column<=Math.min(count-1,Math.floor(cx)+6);column++){
      const key=row*count+column,prev=resident.get(key)?.lod??farLod
      const distance=side*Math.hypot(column+.5-cx,row+.5-cz)
      if(distance>970+(prev<3?60:0))continue
      const lod=distance<236+(prev===0?52:0)?0:distance<488+(prev<=1?56:0)?1:2
      plan.push({key,column,row,lod,distance})
    }
  }
  return plan.sort((a,b)=>a.distance-b.distance)
}

function indices(out:Uint16Array|Uint32Array,start:number,width:number,n:number,origin=0){
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const i=origin+z*width+x
    out[start++]=i;out[start++]=i+width;out[start++]=i+1
    out[start++]=i+width;out[start++]=i+width+1;out[start++]=i+1
  }
}

// Single far draw covers the entire island, including teleports and the first
// frame. Each detailed tile removes only its matching 200m square of indices;
// restoring a tile never samples the heightfield a second time.
export class DistantIsland{
  readonly geometry=new T.BufferGeometry()
  readonly width:number
  readonly count:number
  readonly depth:T.DataTexture
  private index:T.BufferAttribute
  private active:number
  private slots:number[]
  private keys:number[]
  constructor(map:Island){
    this.count=exteriorBlueprint[map].extent/side
    this.width=this.count*coarse+1
    this.active=this.count*this.count
    this.keys=Array.from({length:this.active},(_,i)=>i)
    this.slots=this.keys.slice()
    const positions=new Float32Array(this.width*this.width*3)
    const index=new Uint32Array(this.active*coarse*coarse*6)
    const depth=new Uint8Array(this.width*this.width)
    for(let r=0;r<this.count;r++)for(let c=0;c<this.count;c++){
      const {origin,heights,stride,delta}=exteriorTile(map,c,r,farLod)
      const start=r*coarse*this.width+c*coarse
      indices(index,(r*this.count+c)*6*coarse*coarse,this.width,coarse,start)
      for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
        const offset=start+j*this.width+i,y=heights[j*stride+i]
        positions[3*offset]=origin.x+i*delta
        positions[3*offset+1]=y
        positions[3*offset+2]=origin.z+j*delta
        depth[offset]=Math.max(0,Math.min(255,Math.round(128-6*y)))
      }
    }
    this.index=new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage)
    this.geometry.setAttribute('position',new T.BufferAttribute(positions,3))
    this.geometry.setIndex(this.index)
    this.geometry.computeVertexNormals()
    this.depth=new T.DataTexture(depth,this.width,this.width,T.RedFormat)
    this.depth.minFilter=this.depth.magFilter=T.LinearFilter
    this.depth.needsUpdate=true
  }
  // Keep active slots contiguous: one swap removes a square and a single
  // sub-buffer upload restores it. No full-map index rebuild on camera moves.
  cover(key:number,detailed:boolean){
    const k=this.slots[key]
    if((k>=this.active)===detailed)return
    const last=detailed?--this.active:this.active++
    const move=this.keys[last]
    this.keys[k]=move;this.slots[move]=k
    this.keys[last]=key;this.slots[key]=last
    const size=coarse*coarse*6
    const target=detailed?k:last,source=detailed?move:key
    if(target<this.active){
      const offset=(Math.floor(source/this.count)*this.width+source%this.count)*coarse
      indices(this.index.array as Uint32Array,target*size,this.width,coarse,offset)
      this.index.addUpdateRange(target*size,size)
      this.index.needsUpdate=true
    }
    this.geometry.setDrawRange(0,this.active*size)
  }
  dispose(){this.depth.dispose();this.geometry.dispose()}
}

export function makeTerrainPage(tile:Samples){
  const {origin,stride,delta,heights}=tile,n=stride-1
  const pos=new Float32Array(stride*stride*3)
  const index=new Uint16Array(n*n*6)
  for(let z=0;z<stride;z++)for(let x=0;x<stride;x++){
    const i=z*stride+x
    pos[i*3]=origin.x+x*delta
    pos[i*3+1]=heights[i]
    pos[i*3+2]=origin.z+z*delta
  }
  indices(index,0,stride,n)
  const geometry=new T.BufferGeometry()
  geometry.setIndex(new T.BufferAttribute(index,1))
  geometry.setAttribute('position',new T.BufferAttribute(pos,3))
  geometry.computeVertexNormals()
  return geometry
}

// The lower-resolution page owns the common edge. Project intermediate
// vertices onto that exact segment instead of leaving visible vertical skirts
// in straits. Read canonical samples so promotion restores the original edge.
export function stitchPage(geometry:T.BufferGeometry,tile:Samples,lod:Detail,neighbors:readonly number[]){
  const pos=geometry.getAttribute('position') as T.BufferAttribute
  const {stride,heights}=tile,n=stride-1
  for(let edge=0;edge<4;edge++){
    const step=1<<Math.max(0,neighbors[edge]-lod)
    const origin=edge===1?n:edge===2?n*stride:0
    const inc=edge%2?stride:1
    for(let t=1;t<n;t++){
      const a=t-t%step,k=origin+inc*a
      const f=(t-a)/step
      pos.setY(origin+inc*t,(1-f)*heights[k]+f*heights[k+step*inc])
    }
  }
  pos.needsUpdate=true
  geometry.computeVertexNormals()
  geometry.boundingSphere=null
}

// Return the actual rendered triangle, not a bilinear approximation or a
// bridge deck. This only guards the visual near plane on sharp cut banks.
export function pageHeight(tile:Samples,geometry:T.BufferGeometry,x:number,z:number){
  const {stride,origin,delta}=tile
  const u=Math.max(0,Math.min(stride-1,(x-origin.x)/delta))
  const v=Math.max(0,Math.min(stride-1,(z-origin.z)/delta))
  const i=Math.min(stride-2,Math.floor(u)),j=Math.min(stride-2,Math.floor(v))
  const pos=geometry.getAttribute('position'),p=j*stride+i
  const a=u-i,b=v-j
  const east=pos.getY(p+1),south=pos.getY(p+stride)
  return a+b<=1?pos.getY(p)*(1-a-b)+east*a+south*b
    :pos.getY(p+stride+1)*(a+b-1)+east*(1-b)+south*(1-a)
}
