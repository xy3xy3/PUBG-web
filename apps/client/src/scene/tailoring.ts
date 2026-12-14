import * as T from 'three'
import {Batch,painted,random} from './geometry.js'

const {abs,cos,sin,PI,min,max,round}=Math
const TAU=2*PI

// Packed material sample: broad dye variation, ripstop weave, and surface scuffs.
function shellMap() {
  const rng=random(13977)
  const tex=painted(512,512,c=>{
    const pixels=c.createImageData(512,512)
    for(let i=0;i<512*512;i++) {
      const x=i%512,y=i>>9
      const warp=(x%4<2)!==(y%4<2)
      pixels.data[4*i]=126
      pixels.data[4*i+1]=125+(warp?69:-69)+rng()*46+((x%32<3||y%32<3)?-77:0)
      pixels.data[4*i+2]=rng()*121
      pixels.data[4*i+3]=255
    }
    for(let n=4;n<=128;n*=2){
      const scale=512/n
      const noise=Float32Array.from({length:n*n},()=>rng()-.5)
      for(let y=0;y<512;y++){
        const j=Math.floor(y/scale),dy=y/scale-j
        const a=j*n,b=(j+1)%n*n
        for(let x=0;x<512;x++){
          const i=Math.floor(x/scale),dx=x/scale-i,r=(i+1)%n
          const v=(noise[a+i]*(1-dx)+noise[a+r]*dx)*(1-dy)+(noise[b+i]*(1-dx)+noise[b+r]*dx)*dy
          pixels.data[(x+512*y)*4]+=v*(94/Math.pow(n/4,.19))
        }
      }
    }
    c.putImageData(pixels,0,0)
    for(let j=0;j<1250;j++){
      const x=rng()*512,y=rng()*512
      c.strokeStyle='rgba(173,128,255,'+(.3+.7*rng())+')'
      c.lineWidth=.4+1.1*rng()
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(x+rng()*5,y+rng()**4*18-2)
      c.stroke()
    }
  })
  tex.colorSpace=T.NoColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

export function textile() {
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:shellMap(),roughness:.69})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 finish; varying vec2 vFinish;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;')
    shader.fragmentShader='varying vec2 vFinish;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 textile=texture2D(map,vMapUv).rgb;
      float fabric=vFinish.x;
      float dust=smoothstep(.62,.86,textile.r);
      float scratch=smoothstep(.56,.82,textile.b);
      float weave=1.0+fabric*(textile.g-.53)*.43;
      diffuseColor.rgb*=vFinish.y*weave*(.62+.63*textile.r);
      diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.28,.24,.193),dust*(.10+.17*fabric));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.56,.49),scratch*(.36-.28*fabric));
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float grain=textile.g*textile.r*textile.g;
      normal=normalize(normal+fabric*vec3(dFdx(grain),dFdy(grain),0.)*.23);
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(.27+.57*fabric+.17*(1.-textile.r)+.12*scratch,.25,1.);
    `).replace('#include <metalnessmap_fragment>','float metalnessFactor=.42*(1.-fabric);')
    .replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=vec3(.04,.047,.05)*rim*rim*fabric*vFinish.y;
      #include <opaque_fragment>
    `)
  }
  return mat
}

// Each ring records height, width, depth, offset to the rear and compression.
// Fade the gathers under constraining straps; vary their direction across the seam.
type Ring=[number,number,number,number?,number?]
type Point=[number,number,number]
type Finish={fold?:number;roundness?:number;fiber?:number;seed?:number;n?:number;spacing?:number}
const signPow=(n:number,p:number)=>Math.sign(n)*Math.pow(abs(n),p)
function loft(rows:Ring[],{fold=.025,roundness=1,seed=0,n=20,spacing=.018}:Finish) {
  const pos:number[]=[],uv:number[]=[],index:number[]=[],shade:number[]=[]
  const width=max(...rows.map(r=>r[1]))
  const depth=max(...rows.map(r=>r[2]))
  const repeats=max(1,round((width+depth)*6))
  let rowIndex=0
  for(let k=0;k<rows.length-1;k++){
    const [Y,W,D,Z=0,C=1]=rows[k]
    const [y,w,d,z=0,c=1]=rows[k+1]
    const steps=max(1,round((Y-y)/spacing))
    for(let j=k?1:0;j<=steps;j++){
      const t=j/steps,h=Y+(y-Y)*t
      const cx=W+(w-W)*t,cz=D+(d-D)*t
      const compress=C+(c-C)*t
      for(let i=0;i<=n;i++) {
        const a=i*TAU/n, ax=sin(a),az=cos(a)
        const X=signPow(ax,roundness),Z0=signPow(az,roundness)
        const grad=h*89+2.3*ax+1.8*az+seed
        const wave=sin(grad+1.63*sin(h*24+3*a+seed))+.6*cos(3*a-h*188)+.42*sin(5*a+h*96)
        const seam=abs(cos(a))<.06
        const ripple=1+fold*(wave-.52*Number(seam))
        const off=fold*.052*sin(4*a+grad)
        pos.push(X*cx*.5*ripple,h+off,Z0*cz*.5*ripple+Z+(z-Z)*t)
        shade.push(compress*max(.45,1+fold*wave*3.36-fold*Number(seam)*1.46))
        uv.push(repeats*i/n,h*4.28)
        if(i<n&&rowIndex){
          const p=(rowIndex-1)*(n+1)+i
          index.push(p,p+n+1,p+1,p+1,p+n+1,p+n+2)
        }
      }
      rowIndex++
    }
  }
  for(let i=1;i<n-1;i++){
    const last=(rowIndex-1)*(n+1)
    index.push(0,i,i+1,last,last+i+1,last+i)
  }
  const g=surface(pos,uv,index)
  const normals=g.attributes.normal
  for(let i=0;i<pos.length/3;i+=n+1) {
    const average=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,i+n)).normalize()
    normals.setXYZ(i,average.x,average.y,average.z)
    normals.setXYZ(i+n,average.x,average.y,average.z)
  }
  return {g,shade}
}
function surface(pos:number[],uv:number[],index:number[]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export class Tailor extends Batch {
  private finish:number[]=[]
  private fiber=.43
  private shade?:number[]
  panelPart(geometry:T.BufferGeometry,tint:number,fiber:number) {
    this.fiber=fiber
    this.part(geometry,tint,0,0,0)
    this.fiber=.43
  }
  override part(...args:Parameters<Batch['part']>) {
    const g=args[0]
    for(let i=0;i<g.attributes.position.count;i++){
      const ambient=(this.shade?.[i]??1)*(.914+.092*g.attributes.normal.getY(i))
      this.finish.push(this.fiber,ambient)
    }
    return super.part(...args)
  }
  override mesh<M extends T.Material>(mat:M) {
    const mesh=super.mesh(mat)
    // Bake short-range occlusion where straps and pouches meet. The mask
    // follows the rigid sections of the IK rig and costs no extra draw passes.
    const {position,normal}=mesh.geometry.attributes
    const occupied=new Uint8Array(64*80*64)
    const address=(x:number,y:number,z:number)=>round(32+x*57)+64*(round(30+y*57)+80*round(32+z*57))
    for(let i=0;i<position.count;i++) {
      occupied[address(position.getX(i),position.getY(i),position.getZ(i))]=1
    }
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i)
      const local=address(x+.022*nx,y+.022*ny,z+.022*nz)
      const wide=address(x+.039*nx,y+.039*ny,z+.039*nz)
      const near=occupied[local]||0
      const far=occupied[wide]||0
      this.finish[i*2+1]*=1-.21*near-.11*far
    }
    mesh.geometry.setAttribute('finish',new T.Float32BufferAttribute(this.finish,2))
    return mesh
  }
  panel(tint:number,rows:Ring[],options:Finish={},x=0,y=0,z=0,roll=0) {
    const {g,shade}=loft(rows,options)
    this.shade=shade
    this.fiber=options.fiber??.93
    this.part(g,tint,x,y,z,1,1,1,0,0,roll)
    this.shade=undefined
    this.fiber=.43
    return this
  }
  cord(color:number,r:number,points:Point[],n=11) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    this.fiber=.77
    this.part(new T.TubeGeometry(path,n,r,5),color,0,0,0)
    this.fiber=.43
    return this
  }
  webbing(color:number,width:number,points:Point[],face=1,stitch=true) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const pos:number[]=[],uv:number[]=[],ix:number[]=[],shade:number[]=[]
    const length=path.getLength()
    const n=max(5,round(length/.026))
    const bands=[-.5,-.433,-.317,.317,.433,.5]
    const h=[0,.0048,.0033,.0031,.0048,0]
    for(let j=0;j<=n;j++) {
      const pt=path.getPoint(j/n)
      for(let i=0;i<bands.length;i++){
        pos.push(pt.x+bands[i]*width,pt.y,pt.z+h[i]*face)
        uv.push((bands[i]+.5)*.36,j/n*length*4.28)
        shade.push([.52,.98,.83,.83,.98,.52][i])
        if(i<bands.length-1&&j<n){
          const k=j*bands.length+i
          ix.push(k,k+6,k+1,k+1,k+6,k+7)
        }
      }
    }
    if(face<0)ix.reverse()
    this.fiber=1
    this.shade=shade
    this.part(surface(pos,uv,ix),color,0,0,0)
    this.shade=undefined
    this.fiber=.43
    if(stitch)for(const side of [-1,1]) {
      this.cord(0x969384,.00092,points.map(([x,y,z])=>[x+width*.376*side,y,z+face*.005]),max(5,round(n*.58)))
    }
    return this
  }
}
