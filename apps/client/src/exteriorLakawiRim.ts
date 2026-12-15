import * as T from 'three'
import {exteriorHeight,exteriorLakawiPanDistance,exteriorLakawiPans,exteriorTileSize as side} from '@rift/game'

type Grid={origin:{x:number,z:number};stride:number;delta:number;heights:Float32Array}
type Edge={i:number;a:number;b:number;t:number}
type Refined={cells:Map<number,number[]>;edges:Edge[];step:number;n:number;ratio:number}

export function touchesLakawiPans(x:number,z:number){
  return exteriorLakawiPans.some(p=>{
    const m=p.feather+3.15
    return x<p.x+p.w*.5+m&&x+side>p.x-p.w*.5-m&&z<p.z+p.d*.5+m&&z+side>p.z-p.d*.5-m
  })
}

/** Refine only cells along a rounded pan rim, not every terrain tile or
 * the deep sea. The actor and each fresh vertex sample the same terrain. */
export function lakawiRimPage(tile:Grid){
  const {origin,delta,stride,heights}=tile,n=stride-1,ratio=4
  if(delta>3.125||!touchesLakawiPans(origin.x,origin.z))return
  const marked=new Uint8Array(n*n),reach=delta*Math.SQRT1_2
  let count=0
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=origin.x+delta*(i+.5),z=origin.z+delta*(j+.5)
    if(exteriorLakawiPans.some(p=>{
      const m=p.feather+reach
      if(Math.abs(x-p.x)>p.w*.5+m||Math.abs(z-p.z)>p.d*.5+m)return false
      const d=exteriorLakawiPanDistance(p,x,z)
      return d>=-reach&&d<=p.feather+reach
    })){marked[j*n+i]=1;count++}
  }
  if(!count)return
  const position:number[]=[],indices:number[]=[],ids=new Map<number,number>(),cells=new Map<number,number[]>(),edges:Edge[]=[]
  const fineStride=ratio*n+1,step=delta/ratio
  for(let j=0;j<stride;j++)for(let i=0;i<stride;i++)
    position.push(origin.x+i*delta,heights[j*stride+i],origin.z+j*delta)
  const inRim=(x:number,z:number)=>x>=0&&z>=0&&x<n&&z<n&&!!marked[z*n+x]
  const point=(x:number,z:number,i:number,j:number)=>{
    if(i%ratio===0&&j%ratio===0)return (z+j/ratio)*stride+x+i/ratio
    const key=(z*ratio+j)*fineStride+x*ratio+i,seen=ids.get(key)
    if(seen!==undefined)return seen
    const px=origin.x+(x*ratio+i)*step,pz=origin.z+(z*ratio+j)*step,index=position.length/3
    let a=-1,b=-1,t=0
    if(j===0&&!inRim(x,z-1)||j===ratio&&!inRim(x,z+1)){
      a=(z+j/ratio)*stride+x;b=a+1;t=i/ratio
    }else if(i===0&&!inRim(x-1,z)||i===ratio&&!inRim(x+1,z)){
      a=z*stride+x+i/ratio;b=a+stride;t=j/ratio
    }
    const y=a<0?exteriorHeight('sanhok',px,pz):(1-t)*heights[a]+t*heights[b]
    if(a>=0)edges.push({i:index,a,b,t})
    ids.set(key,index);position.push(px,y,pz)
    return index
  }
  const face=(a:number,b:number,c:number,d:number)=>indices.push(a,c,b,c,d,b)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i
    if(!marked[k]){
      const q=j*stride+i
      face(q,q+1,q+stride,q+stride+1)
      continue
    }
    const sub:number[]=[]
    for(let v=0;v<=ratio;v++)for(let u=0;u<=ratio;u++)sub.push(point(i,j,u,v))
    const r=ratio+1
    for(let v=0;v<ratio;v++)for(let u=0;u<ratio;u++){
      const k=v*r+u
      face(sub[k],sub[k+1],sub[k+r],sub[k+r+1])
    }
    cells.set(k,sub)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setIndex(new T.BufferAttribute(position.length/3<65536?Uint16Array.from(indices):Uint32Array.from(indices),1))
  g.computeVertexNormals()
  g.userData.lakawiRim={cells,edges,n,ratio,step} satisfies Refined
  return g
}

/** Midpoints that border coarse cells or neighboring pages stay on the
 * current coarse edge, including after those pages change detail. */
export function rejoinLakawiRim(geometry:T.BufferGeometry,positions:T.BufferAttribute){
  const rim=geometry.userData.lakawiRim as Refined|undefined
  if(!rim)return
  for(const {i,a,b,t} of rim.edges)positions.setY(i,(1-t)*positions.getY(a)+t*positions.getY(b))
}

export function lakawiRimHeight(tile:Grid,geometry:T.BufferGeometry,x:number,z:number){
  const rim=geometry.userData.lakawiRim as Refined|undefined
  if(!rim)return
  const u=(x-tile.origin.x)/tile.delta,v=(z-tile.origin.z)/tile.delta,ix=Math.floor(u),iz=Math.floor(v)
  if(ix<0||iz<0||ix>=rim.n||iz>=rim.n)return
  const cell=rim.cells.get(iz*rim.n+ix)
  if(!cell)return
  const p=(u-ix)*rim.ratio,q=(v-iz)*rim.ratio,i=Math.min(rim.ratio-1,Math.floor(p)),j=Math.min(rim.ratio-1,Math.floor(q))
  const f=p-i,t=q-j,index=j*(rim.ratio+1)+i
  const {position}=geometry.attributes,row=rim.ratio+1
  const nw=position.getY(cell[index]),ne=position.getY(cell[index+1])
  const sw=position.getY(cell[index+row]),se=position.getY(cell[index+row+1])
  return f+t<=1?nw*(1-f-t)+ne*f+sw*t:se*(f+t-1)+ne*(1-t)+sw*(1-f)
}
