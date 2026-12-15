import * as T from 'three'
import {exteriorNetwork,exteriorHeight,exteriorQuarryBounds,exteriorQuarryPonds,exteriorQuarryRockMask,exteriorQuarryWater} from '@rift/game'
import type {Island} from './exteriorGrid.js'

type Disk=(typeof exteriorQuarryPonds)[number]
type SiteLight={sky:T.IUniform<T.Texture>,clock:T.IUniform<number>,density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

// Each disk is bounded by the same ellipse as the swimmer. Terrain depth
// is sampled onto small radial rings; the depth buffer still hides water
// behind drawn land and the final dry strip discards, not paints a sheet.
export function quarryWaterGeometry(map:Island,detail:boolean){
  const circum=detail?72:32,rings=detail?16:7
  const verts:number[]=[],depth:number[]=[],indices:number[]=[]
  const emit=(pond:Disk,r:number,a:number,cos:number,sin:number)=>{
    const i=r*Math.cos(a)*pond.rx,j=r*Math.sin(a)*pond.rz
    const x=pond.x+i*cos-j*sin,z=pond.z+i*sin+j*cos
    verts.push(x,pond.water,z)
    const bed=exteriorHeight(map,x,z)
    depth.push(exteriorQuarryWater(map,x,z)===undefined?Math.min(-.015,pond.water-bed):pond.water-bed)
  }
  if(map==='sanhok')for(const p of exteriorQuarryPonds){
    const start=depth.length,cos=Math.cos(p.angle),sin=Math.sin(p.angle)
    emit(p,0,0,cos,sin)
    for(let j=1;j<=rings;j++)for(let i=0;i<circum;i++)emit(p,j/rings,i*Math.PI*2/circum,cos,sin)
    for(let a=0;a<circum;a++){
      const b=(a+1)%circum
      indices.push(start,start+1+b,start+1+a)
      for(let r=1;r<rings;r++){
        const inA=start+1+(r-1)*circum+a,inB=inA-a+b,outA=inA+circum,outB=inB+circum
        indices.push(inA,outB,outA,inA,inB,outB)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('bedDepth',new T.Float32BufferAttribute(depth,1))
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}

export function quarryWaterMaterial(light:SiteLight){
  return new T.ShaderMaterial({
    uniforms:{sky:light.sky,clock:light.clock,density:light.density,fogTint:light.fogTint},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float bedDepth;
      varying float sedimentDepth;
      varying vec3 waterWorld;
      void main(){
        waterWorld=(modelMatrix*vec4(position,1.)).xyz;
        sedimentDepth=bedDepth;
        gl_Position=projectionMatrix*viewMatrix*vec4(waterWorld,1.);
      }
    `,
    fragmentShader:`
      varying float sedimentDepth;
      varying vec3 waterWorld;
      uniform sampler2D sky;
      uniform float clock,density;
      uniform vec3 fogTint;
      void main(){
        if(sedimentDepth<=.012)discard;
        vec2 p=waterWorld.xz;
        vec3 dif=cameraPosition-waterWorld,view=normalize(dif);
        float pix=length(fwidth(p));
        // Non-oceanic ripples: short and subdued in sheltered muddy water.
        float k=(1.-smoothstep(.17,1.25,pix))*.0065;
        float a=p.x*.9+p.y*1.12+clock*.73+sin(p.y*.086);
        float b=p.y*.58-p.x*.73-clock*.29+sin(p.x*.063);
        vec3 n=normalize(vec3(sin(a)*k,1.,cos(b)*k));
        vec3 ray=reflect(-view,n);
        vec3 gloss=texture2D(sky,vec2(atan(ray.z,ray.x)/6.283185+.5,asin(clamp(ray.y,-1.,1.))/3.14159+.5)).rgb;
        float swell=.5+.32*sin(p.x*.168+p.y*.054)+.18*cos(p.y*.138-p.x*.081);
        vec3 silt=mix(vec3(.37,.31,.191),vec3(.202,.194,.122),smoothstep(.12,2.65,sedimentDepth+swell*.33));
        silt*=.96+.084*swell;
        float fresnel=.105+.59*pow(1.-max(0.,dot(view,n)),3.7);
        vec3 shaded=mix(silt,gloss,fresnel);
        float fog=exp(-dot(dif,dif)*density*density);
        gl_FragColor=vec4(mix(fogTint,shaded,fog),smoothstep(.012,.32,sedimentDepth)*.92);
        #include <colorspace_fragment>
      }
    `,
  })
}

export class QuarryPools{
  private mesh?:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private level=false
  constructor(private light:SiteLight){}
  update(scene:T.Scene,eye:T.Vector3){
    let d2=Infinity
    for(const p of exteriorQuarryPonds)d2=Math.min(d2,(eye.x-p.x)**2+(eye.z-p.z)**2+(eye.y-p.water)**2)
    if(d2>(this.mesh?745:700)**2){
      this.unload()
      return
    }
    const detail=d2<(this.level?244:211)**2
    if(!this.mesh){
      this.mesh=new T.Mesh(quarryWaterGeometry('sanhok',detail),quarryWaterMaterial(this.light))
      scene.add(this.mesh)
    }else if(detail!==this.level){
      const next=quarryWaterGeometry('sanhok',detail)
      this.mesh.geometry.dispose()
      this.mesh.geometry=next
    }
    this.level=detail
  }
  private unload(){
    if(!this.mesh)return
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose();this.mesh.material.dispose()
    this.mesh=undefined
    this.level=false
  }
  dispose(){this.unload()}
}

/** Small original mask from the shared quarry profile. It is the same
 * footprint used to suppress canopy roots on the excavated stone. */
export function quarrySurface(){
  const size=256,bounds=exteriorQuarryBounds,data=new Uint8Array(size*size)
  const network=exteriorNetwork('sanhok')
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=bounds.minX+(i+.5)/size*(bounds.maxX-bounds.minX)
    const z=bounds.minZ+(j+.5)/size*(bounds.maxZ-bounds.minZ)
    data[j*size+i]=Math.round(255*exteriorQuarryRockMask(x,z,network.roadDistance(x,z)))
  }
  const mask=new T.DataTexture(data,size,size,T.RedFormat)
  mask.magFilter=mask.minFilter=T.LinearFilter
  mask.needsUpdate=true
  return {mask,rect:new T.Vector4(bounds.minX,bounds.minZ,bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ)}
}
