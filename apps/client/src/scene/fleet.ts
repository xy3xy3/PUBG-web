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
    // Build runs of oxidised paint, not a second detail texture. The
    // opaque base stays usable by the plain, darkened wreck material.
    for(let i=0;i<125;i++){
      const x=rng()*256,y=rng()*256,h=6+rng()**2*44
      for(let j=0;j<5;j++){
        c.fillStyle='rgba(105,72,43,'+(.11-j*.019)+')'
        c.fillRect(x+j*.13,y+h*j/5,1+rng()*2,h/5)
      }
      if(i%4===0){
        c.fillStyle='#a18c72'
        c.fillRect(x-1,y,1+rng()*5,1)
      }
    }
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

// Each opaque batch already has a colour per vertex. Pack a finish mask
// in its unused alpha channel (8 bytes per vertex instead of 12). This
// leaves every body and each independently moving wheel a single draw.
export function finishVehicle(g:T.BufferGeometry,key:string){
  const frame=key.startsWith('frame:')||key.startsWith('lod:')
  const {color,position,normal,uv}=g.attributes
  const glass=key.startsWith('glass:')
  const wheel=key.startsWith('tire:')||key.startsWith('rolling:')||key==='motoWheel'||key==='cycle:wheel'
  const soft=key.endsWith(':raft')||key.endsWith(':glider')
  const packed=new T.Uint16BufferAttribute(position.count*4,4,true)
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    if(glass){
      const top=T.MathUtils.smoothstep(y,1.09,1.65)
      packed.setXYZW(i,.011+.037*top,.019+.058*top,.024+.079*top,1)
      continue
    }
    const r=color.getX(i),v=color.getY(i),b=color.getZ(i)
    if(!frame&&!wheel){
      // Seats, cranks and the transport share materials with wheels and
      // frames. Use the same layout to avoid shader switches mid-batch.
      packed.setXYZW(i,r,v,b,0)
      continue
    }
    const high=Math.max(r,v,b),low=Math.min(r,v,b)
    if(wheel){
      // Dark tread, a dusty shoulder and a brighter cut rim. Object-space
      // radius is invariant under steering, spin and puncture scaling.
      const rim=T.MathUtils.smoothstep(high,.032,.084)
      const radius=Math.hypot(y,z)
      const dust=(1-rim)*T.MathUtils.smoothstep(radius,.28,.43)
      const lip=1+rim*.23*T.MathUtils.smoothstep(radius,.16,.26)
      packed.setXYZW(i,r*lip+.007*dust,v*lip+.005*dust,b*lip+.003*dust,rim)
      continue
    }
    // The frame palette reserves dark neutrals for seals, canvas and
    // straps, chromatic mid-tones for enamel and pale greys for bare trim.
    const trim=high-low<.042&&high>.105
    const paint=!soft&&!trim&&high>.075
    const dust=1-T.MathUtils.smoothstep(y,.39,1.06)
    const shade=(1-.49*dust)*(1+.43*Math.min(0,normal.getY(i)))
    const mask=trim?.96:paint?.54:high>.035?.16:.025
    const tint=paint?1.09:1
    const lift=(r+v+b)/3*(1-tint)*shade
    packed.setXYZW(i,
      T.MathUtils.clamp(r*tint*shade+lift+.016*dust,0,1),
      T.MathUtils.clamp(v*tint*shade+lift+.011*dust,0,1),
      T.MathUtils.clamp(b*tint*shade+lift+.006*dust,0,1),
      mask*(1-.28*dust))
    // Continuous projection across the existing panel bevels. Rain traces
    // run down the doors rather than stretching over each individual part.
    uv.setXY(i,(x+.79*z)*.61,(y-.35*z+.18*x)*.61)
  }
  g.setAttribute('color',packed)
}

// A narrow clear-finish highlight uses the existing GGX lobe and sky
// lookup. No second environment sample, screen pass, or per-car uniform.
function coat(mat:T.MeshStandardMaterial){
  mat.customProgramCacheKey=()=>'fleet-coat'
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      #ifdef USE_COLOR_ALPHA
        diffuseColor.a = opacity;
        #ifdef USE_MAP
          if(vColor.a>0.){
            float enamel = smoothstep(.14,.56,vColor.a);
            float alloy = smoothstep(.65,.92,vColor.a);
            float oxide = smoothstep(.08,.36,sampledDiffuseColor.r-sampledDiffuseColor.b);
            float soil = 1.-smoothstep(.52,.88,sampledDiffuseColor.g);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19,.105,.052), oxide * enamel * .45);
            roughnessFactor = mix(.83,max(.18,roughness*.63),enamel) + .09*alloy + .23*soil;
            metalnessFactor = mix(.025,.24,enamel) + .43*alloy;
          }
        #else
          roughnessFactor = mix(roughness,.37,vColor.a);
          #ifdef USE_ENVMAP
            metalnessFactor = .44*vColor.a;
          #else
            // No sky on low-cost wheels: retain diffuse light in shadow.
            metalnessFactor = .17*vColor.a;
          #endif
        #endif
      #endif`)
  }
}

// Only the fallback needs a separate sky. Three prefilters it once and
// shares that result between paint and glazing if the scene has no sky.
export class Fleet {
  private panels=sheetMetal()
  private skyReleased=false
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
    coat(this.metal)
    coat(this.rubber)
    this.glass.forceSinglePass=true
    this.glass.customProgramCacheKey=()=>'fleet-glazing'
    this.glass.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim = pow2(1.-saturate(dot(normal,geometryViewDir)));
        diffuseColor.a = opacity * (.84 + .69*rim);
        outgoingLight += reflectedLight.indirectSpecular * (.52+rim);
        outgoingLight *= mix(vec3(1.04,1.,.955),vec3(.74,.96,1.13),rim);
        #include <opaque_fragment>`)
    }
    this.sky.addEventListener('dispose',()=>{this.skyReleased=true})
    this.sky.mapping=T.EquirectangularReflectionMapping
    this.metal.envMap=this.glass.envMap=this.sky
  }
  weather(wet:number,sceneProbe=false) {
    // Null opts into Three's scene environment and live storm intensity.
    // The landscape alone owns the PMREM; low quality keeps the local sky.
    this.metal.envMap=this.glass.envMap=sceneProbe?null:this.sky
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
    // The generic material release may already have found this map on a
    // low-quality frame or a cached wreck. A detached sky still belongs here.
    if(!this.skyReleased)this.sky.dispose()
  }
  get(key:string,make:()=>Batch,m:T.Material=this.metal) {
    if(!this.meshes.has(key)){
      const mesh=make().mesh(m)
      if(m===this.metal||m===this.rubber||m===this.glass)finishVehicle(mesh.geometry,key)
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
