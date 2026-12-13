import {Float32BufferAttribute,PlaneGeometry,type BufferAttribute} from 'three'
import {terrainOffset,type State} from '@rift/game'

type Cut=NonNullable<State['terrainCuts']>[number]
export function cutsNear(cuts:readonly Cut[]|undefined,x:number,z:number,half:number){
  return cuts?.filter(c=>Math.abs(c.x-x)<half+c.radius&&Math.abs(c.z-z)<half+c.radius)??[]
}
export const cutVersion=(cuts:readonly Cut[])=>cuts.map(c=>[c.x,c.z,c.radius,c.depth].join(',')).join(';')

/** Subdivide the original two surface triangles in every cell. In particular
 * the fine edge sits exactly on the existing coarse edge at tile boundaries. */
function interpolate(attr:BufferAttribute,component:number,row:number,col:number,n:number,u:number,v:number){
  const k=row*(n+1)+col,index=k*attr.itemSize+component,a=attr.array
  const stride=attr.itemSize,next=(n+1)*stride
  const h=a[index+stride]*u+a[index+next]*v
  return u+v<=1?h+a[index]*(1-u-v):
    a[index+next+stride]*(u+v-1)+a[index+stride]*(1-v)+a[index+next]*(1-u)
}

export function cutMesh(base:PlaneGeometry,cx:number,cz:number,s:Pick<State,'config'|'terrainCuts'>){
  const {width,widthSegments:steps}=base.parameters,n=steps*2
  const grid=new PlaneGeometry(width,width,n,n).rotateX(-Math.PI/2).translate(cx,0,cz)
  const basePos=base.getAttribute('position') as BufferAttribute,baseFields=base.getAttribute('fields') as BufferAttribute
  const pos=grid.getAttribute('position'),uv=grid.getAttribute('uv')
  const fields=new Float32Array(pos.count*3),cut=new Float32Array(pos.count)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    const col2=i%(n+1)/2,row2=Math.floor(i/(n+1))/2
    const col=Math.min(steps-1,Math.floor(col2)),row=Math.min(steps-1,Math.floor(row2)),u=col2-col,v=row2-row
    const d=terrainOffset(s,x,z),y=interpolate(basePos,1,row,col,steps,u,v)+d
    pos.setY(i,y)
    uv.setXY(i,x/10,z/10)
    fields[3*i]=interpolate(baseFields,0,row,col,steps,u,v)
    fields[3*i+1]=y
    fields[3*i+2]=interpolate(baseFields,2,row,col,steps,u,v)
    cut[i]=d<0?-d:0
  }
  grid.setAttribute('fields',new Float32BufferAttribute(fields,3))
  grid.setAttribute('excavation',new Float32BufferAttribute(cut,1))
  grid.computeVertexNormals()
  return grid
}
