import * as T from 'three'
import {Batch} from './geometry.js'
import {black,iron,sides} from './fleet.js'

// Crown a sheet from front to back using a few transverse stations. Unlike
// scaling a rounded box this keeps the stamped shoulder and rolled outer lip
// the same thickness as the panel narrows. Each body is still one draw.
type Station=[z:number,halfWidth:number,top:number]
export function crown(rows:Station[],depth:number){
  const position:number[]=[],uv:number[]=[],indices:number[]=[]
  const contour=[
    [1,-.83],[.997,-.49],[.961,-.30],[.82,-.14],[.43,-.036],
    [0,0],[-.43,-.036],[-.82,-.14],[-.961,-.30],[-.997,-.49],[-1,-.83],
    [-.945,-1],[.945,-1]
  ]
  const n=contour.length
  for(const [k,[z,w,y]] of rows.entries()){
    for(const [j,[u,v]] of contour.entries()){
      position.push(u*w,y+depth*v,z)
      uv.push(u*w*.65,z*.65)
      const i=k*n+j,h=k*n+(j+1)%n
      if(k)indices.push(i-n,h-n,i,h-n,h,i)
    }
  }
  // Split the end caps from the crown so the reflections don't pinch at
  // the triangulation fan or pull a rolled edge flat at the corners.
  for(const last of [false,true]){
    const start=(last?rows.length-1:0)*n,base=position.length/3
    position.push(...position.slice(start*3,(start+n)*3))
    uv.push(...uv.slice(start*2,(start+n)*2))
    for(let j=1;j<n-1;j++){
      if(last)indices.push(base,base+j,base+j+1)
      else indices.push(base,base+j+1,base+j)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// A dark glass seal and two parked wipers follow the existing windshield.
// No new transparent geometry in the driver's view.
export function wipers(b:Batch,y:number,z:number){
  b.box(black,0,y,z,1.67,.036,.043)
  for(const s of sides){
    const x=s*.373
    b.box(iron,x+.166,y+.023,z-.024,.325,.014,.025,0,0,-.09)
      .box(black,x,y+.047,z-.026,.562,.018,.027,0,0,.031)
  }
}

// Continuous return around the cut-out. Keep the inner edge outside the
// sprung wheels at rest, and follow the source flank's 12 segments exactly.
export function wheelLip(b:Batch,side:number,z:number,colour:number){
  const g=new T.RingGeometry(.516,.549,12,1,0,Math.PI)
  b.part(g,colour,.931*side,.477,z,1,.934,1,0,side*Math.PI/2)
  g.dispose()
}
