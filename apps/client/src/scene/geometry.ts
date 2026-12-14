import * as T from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const Tau=Math.PI*2
export function random(seed:number) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
}
export function painted(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d')!)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

export const cube=new T.BoxGeometry()
// RoundedBoxGeometry expands its faces to triangle soup. Index the two
// prototypes once, before Batch duplicates them across the entire scene.
// Keep split normals and UV seams; no per-instance or per-frame welding.
export const soft=mergeVertices(new RoundedBoxGeometry(1,1,1,1,.16),1e-6)
export const padded=mergeVertices(new RoundedBoxGeometry(1,1,1,1,.34),1e-6)
export const oval=new T.SphereGeometry(.5,16,12)
export const tube=new T.CylinderGeometry(.5,.5,1,12)
export const hoop=new T.TorusGeometry(.43,.07,6,20)
export const taper=new T.CylinderGeometry(.3,.5,1,10)
export const quad=new T.PlaneGeometry()
export function suitProfile(rows:number[][]) {
  const geometry=new T.CylinderGeometry(1,1,1,14,rows.length-1)
  const pos=geometry.attributes.position
  for(let i=0;i<pos.count;i++) {
    const [y,w,d,z=0]=rows[Math.min(rows.length-1,Math.round((.5-pos.getY(i))*(rows.length-1)))]
    pos.setXYZ(i,pos.getX(i)*w*.5,y,pos.getZ(i)*d*.5+z)
  }
  geometry.computeVertexNormals()
  return geometry
}

type Tint=number|T.Color
// Bake detail parts once. A limb, building cluster or vehicle costs a single draw call.
export class Batch {
  private positions:number[]=[]
  get vertexCount(){return this.positions.length/3}
  private normals:number[]=[]
  private uvs:number[]=[]
  private colors:number[]=[]
  private indices:number[]=[]
  private v=new T.Vector3()
  private n=new T.Vector3()
  private color=new T.Color()
  private rot=new T.Euler()

  part(g:T.BufferGeometry,tint:Tint,x:number,y:number,z:number,w=1,h=1,d=1,rx=0,ry=0,rz=0) {
    const first=this.positions.length/3
    this.color.set(tint)
    this.rot.set(rx,ry,rz,'YXZ')
    const {position,normal,uv}=g.attributes
    const rotated=!!(rx||ry||rz)
    for(let i=0;i<position.count;i++) {
      const v=this.v.set(position.getX(i)*w,position.getY(i)*h,position.getZ(i)*d)
      const n=this.n.set(normal.getX(i)/w,normal.getY(i)/h,normal.getZ(i)/d).normalize()
      if(rotated) {
        v.applyEuler(this.rot)
        n.applyEuler(this.rot)
      }
      this.positions.push(v.x+x,v.y+y,v.z+z)
      this.normals.push(n.x,n.y,n.z)
      if(g===cube) this.uvs.push((v.x+v.z+x+z)*.35, (v.y+y+Math.abs(n.y)*(v.z+z))*.35)
      else this.uvs.push(uv.getX(i),uv.getY(i))
      this.colors.push(this.color.r,this.color.g,this.color.b)
    }
    if (g.index) for(const n of g.index.array) this.indices.push(n+first)
    else for(let n=0;n<position.count;n++) this.indices.push(n+first)
    return this
  }
  box(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    return this.part(cube,c,x,y,z,w,h,d,rx,ry,rz)
  }
  beam(c:Tint,a:number[],b:number[],diameter:number) {
    const [x,y,z]=a
    const dx=b[0]-x,dy=b[1]-y,dz=b[2]-z
    return this.part(tube,c,x+dx/2,y+dy/2,z+dz/2,diameter,Math.hypot(dx,dy,dz),diameter,Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz))
  }
  mesh<M extends T.Material>(material:M) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
    g.setIndex(this.indices)
    const m=new T.Mesh(g,material)
    m.castShadow=m.receiveShadow=true
    return m
  }
}

let loader=new T.TextureLoader()
// Scene construction is synchronous; use a private manager for just the requests it starts.
export function trackAssets(build:()=>void,progress:(loaded:number,total:number)=>void){
  const manager=new T.LoadingManager()
  let started=false
  manager.onStart=()=>{started=true}
  manager.onProgress=(_,loaded,total)=>progress(loaded,total)
  return new Promise<void>((resolve,reject)=>{
    manager.onLoad=resolve
    manager.onError=url=>reject(new Error('Missing asset: '+url))
    const previous=loader
    loader=new T.TextureLoader(manager)
    try{
      build()
      if(!started)resolve()
    }finally{loader=previous}
  })
}
export function texture(name:string,srgb=true,extension:'jpg'|'webp'='jpg') {
  const tex=loader.load('/art/'+name+'.'+extension)
  if(srgb) tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=4
  return tex
}
export function radial() {
  return painted(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'white')
    g.addColorStop(.45,'rgba(255,255,255,.62)')
    g.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=g
    ctx.fillRect(0,0,64,64)
  })
}

// Tiled fabric grain and chipped paint. Instances reuse one map per material.
export function wear(fabric=false) {
  const rng=random(234)
  const map=painted(512,512,ctx=>{
    ctx.fillStyle='#e6e4df'
    ctx.fillRect(0,0,512,512)
    const rgb=ctx.getImageData(0,0,512,512)
    for(let i=0;i<rgb.data.length;i+=4) {
      const grain=rng()*49-26
      const pattern=fabric?((i/4+Math.floor(i/2048))%3)*13-12:0
      for(let j=0;j<3;j++)rgb.data[i+j]+=grain+pattern
    }
    ctx.putImageData(rgb,0,0)
    if(fabric)return
    for(let i=0;i<3200;i++) {
      const x=512*rng(),y=512*rng()
      ctx.strokeStyle=i%3?'rgba(49,33,17,.31)':'white'
      ctx.lineWidth=rng()*1.2
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+4*rng(),y+rng()**3*21)
      ctx.stroke()
    }
    for(let i=0;i<170;i++){
      const x=512*rng(),y=512*rng()
      const stain=ctx.createRadialGradient(x,y,2,x,y,12+rng()*49)
      stain.addColorStop(0,'rgba(43,35,21,.16)')
      stain.addColorStop(1,'transparent')
      ctx.fillStyle=stain
      ctx.fillRect(x-63,y-63,126,126)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
