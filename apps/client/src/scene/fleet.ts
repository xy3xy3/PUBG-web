import * as T from 'three'
import {Batch,painted,random} from './geometry.js'

export const black=0x161919,iron=0x353b3c,aluminium=0x909690,orange=0xab5528,bone=0xcac4b2,blue=0x2c3d43
export const sides=[-1,1]
export const {sin,cos,PI}=Math

// The same enamel tile is shared by every body. Panel seams belong to the
// shape itself: a painted grid would also tile across handles and windshields.
function sheetMetal() {
  const rng=random(7108)
  const tex=painted(256,256,c=>{
    c.fillStyle='#f1efe9'
    c.fillRect(0,0,256,256)
    for(let i=0;i<370;i++){
      const x=rng()*256,y=rng()*256
      c.fillStyle='rgba(81,68,49,'+rng()*.079+')'
      c.fillRect(x,y,rng()*1.65,rng()**3*22)
    }
    const noise=c.getImageData(0,0,256,256)
    for(let i=0;i<noise.data.length;i+=4){
      const n=(rng()-.5)*25
      for(let j=0;j<3;j++)noise.data[i+j]+=n
    }
    c.putImageData(noise,0,0)
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

// One-time local-space shading, shared by all clones. Darken undercuts and
// a dusty rocker band, leave upward faces clear. No per-frame material edits.
function finish(g:T.BufferGeometry,glass:boolean){
  const {color,position,normal}=g.attributes
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    if(glass){
      const top=T.MathUtils.smoothstep(y,1.09,1.65)
      color.setXYZ(i,.021+.054*top,.032+.085*top,.039+.099*top)
      continue
    }
    const dust=1-T.MathUtils.smoothstep(y,.43,1.02)
    const shade=(1-.34*dust)*(1+.38*Math.min(0,normal.getY(i)))
    color.setXYZ(i,color.getX(i)*shade+.008*dust,color.getY(i)*shade+.006*dust,color.getZ(i)*shade+.004*dust)
  }
}

// Use a compact local reflection probe for paint and glazing. Three builds
// the prefiltered environment once and shares it between these materials.
export class Fleet {
  private panels=sheetMetal()
  private sky=painted(256,128,c=>{
    const gradient=c.createLinearGradient(0,0,0,128)
    gradient.addColorStop(0,'#879fac')
    gradient.addColorStop(.39,'#c5d3d9')
    gradient.addColorStop(.475,'#fff8e5')
    gradient.addColorStop(.51,'#49544c')
    gradient.addColorStop(.64,'#716e60')
    gradient.addColorStop(1,'#48403a')
    c.fillStyle=gradient
    c.fillRect(0,0,256,128)
    const r=random(712)
    for(let i=0;i<100;i++){
      const h=2+r()*12
      c.fillStyle='rgba(37,49,42,'+(.25+r()*.41)+')'
      c.fillRect(r()*256,67-h,1+r()*8,h)
    }
  })
  readonly metal=new T.MeshStandardMaterial({vertexColors:true,map:this.panels,roughness:.44,metalness:.29})
  readonly glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.52,roughness:.12,metalness:.22})
  constructor() {
    this.glass.forceSinglePass=true
    this.sky.mapping=T.EquirectangularReflectionMapping
    this.metal.envMap=this.glass.envMap=this.sky
  }
  weather(wet:number) {
    this.metal.roughness=.49-.32*wet
    this.metal.envMapIntensity=.66-.24*wet
    this.glass.envMapIntensity=1.7-.84*wet
  }
  readonly rubber=new T.MeshStandardMaterial({vertexColors:true,roughness:.86})
  readonly lamps=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  readonly stencil=new T.MeshStandardMaterial({map:painted(1024,256,c=>{
    c.fillStyle='#f8f7e9'
    c.font='900 172px sans-serif'
    c.textAlign='center'
    c.fillText('RIFT  07',512,185,929)
    c.fillRect(53,27,918,6)
    c.fillRect(53,215,918,6)
  }),alphaTest:.51,roughness:.44})
  private meshes=new Map<string,T.Mesh>()
  dispose(release:(mesh:T.Mesh)=>void){
    for(const mesh of this.meshes.values())release(mesh)
    this.meshes.clear()
  }
  get(key:string,make:()=>Batch,m:T.Material=this.metal) {
    if(!this.meshes.has(key)){
      const mesh=make().mesh(m)
      if(key.startsWith('frame:')||key.startsWith('lod:')||key.startsWith('glass:'))finish(mesh.geometry,m===this.glass)
      if(m===this.glass || m===this.stencil || m===this.lamps) mesh.castShadow=false
      this.meshes.set(key,mesh)
    }
    return this.meshes.get(key)!.clone()
  }
}

// Sweep elliptical cross sections along the local Z axis. Offset profiles
// independently to form a raised tail, flattened belly or scalloped intake.
type Ring=[number,number,number,number?]
export function loft(rows:Ring[],n=28) {
  const p:number[]=[],uv:number[]=[],ix:number[]=[]
  for(let j=0;j<rows.length;j++){
    const [z,w,h,y=0]=rows[j]
    for(let i=0;i<=n;i++) {
      const a=2*PI*i/n
      p.push(w*cos(a),y+h*sin(a),z)
      uv.push(2*i/n,z*.31)
      if(i<n&&j>0){
        const v=(j-1)*(n+1)+i
        ix.push(v,v+1,v+n+1,v+1,v+n+2,v+n+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

export function pane(a:number[],b:number[],c:number[],d:number[]) {
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  g.setIndex([0,1,2,0,2,3])
  g.computeVertexNormals()
  return g
}
