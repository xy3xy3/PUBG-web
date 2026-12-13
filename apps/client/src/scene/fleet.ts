import * as T from 'three'
import {Batch,painted,random} from './geometry.js'

export const black=0x151a1c,iron=0x384146,aluminium=0xa4a9a7,orange=0xe55517,bone=0xe7e7dc,blue=0x354f5a
export const sides=[-1,1]
export const {sin,cos,PI}=Math

function sheetMetal() {
  const rng=random(7108)
  const tex=painted(512,512,c=>{
    c.fillStyle='#f1eee8'
    c.fillRect(0,0,512,512)
    for(let y=0;y<=512;y+=128)for(let x=0;x<=512;x+=256) {
      c.strokeStyle='rgba(20,36,45,.42)'
      c.strokeRect(x,y,256,128)
      c.fillStyle='rgba(44,51,55,.43)'
      for(let i=0;i<256;i+=14)c.fillRect(x+i+5,y+4,2,2)
      c.fillStyle='rgba(35,44,49,'+rng()*.09+')'
      c.fillRect(x,y,256,128)
    }
    for(let i=0;i<690;i++){
      const x=rng()*512,y=rng()*512
      c.fillStyle='rgba(52,37,19,'+rng()*.13+')'
      c.fillRect(x,y,rng()*2.5,rng()**3*37)
    }
    const noise=c.getImageData(0,0,512,512)
    for(let i=0;i<noise.data.length;i+=4){
      const n=(rng()-.5)*56
      for(let j=0;j<3;j++)noise.data[i+j]+=n
    }
    c.putImageData(noise,0,0)
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

// Use a compact local reflection probe for paint and glazing. Three builds
// the prefiltered environment once and shares it between these materials.
export class Fleet {
  private panels=sheetMetal()
  private sky=painted(256,128,c=>{
    const gradient=c.createLinearGradient(0,0,0,128)
    gradient.addColorStop(0,'#84adf4')
    gradient.addColorStop(.47,'#effbff')
    gradient.addColorStop(.51,'#707e79')
    gradient.addColorStop(1,'#48403a')
    c.fillStyle=gradient
    c.fillRect(0,0,256,128)
  })
  readonly metal=new T.MeshStandardMaterial({vertexColors:true,map:this.panels,roughness:.5,metalness:.23})
  readonly glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.36,roughness:.083})
  constructor() {
    this.sky.mapping=T.EquirectangularReflectionMapping
    this.metal.envMap=this.glass.envMap=this.sky
  }
  weather(wet:number) {
    this.metal.roughness=.49-.32*wet
    this.metal.envMapIntensity=.38-.16*wet
    this.glass.envMapIntensity=1.31-.87*wet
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
  get(key:string,make:()=>Batch,m:T.Material=this.metal) {
    if(!this.meshes.has(key)){
      const mesh=make().mesh(m)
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
