import * as T from 'three'
import {painted,random} from './scene/geometry.js'
import type {Island} from './exteriorGrid.js'
import {stemRatio,treeWidth,type Copse} from './exteriorSkin.js'

// Match the existing three-column CC0 canopy atlas layout. Tropical cards
// are drawn locally once, including a top view for the aerial camera.
function jungle(){
  const rng=random(35457)
  return painted(1152,960,ctx=>{
    for(let column=0;column<3;column++)for(let row=0;row<3;row++){
      ctx.save()
      ctx.translate(384*column+192,384*row+(row===2?96:171))
      if(row===2)ctx.scale(1,.5)
      if(column===0){
        for(let f=0;f<20;f++){
          ctx.save()
          const side=f%2?-1:1
          if(row===2)ctx.rotate(f*2.4)
          ctx.scale(side*(.44+rng()*.53),1)
          const angle=rng()*2-1.3
          for(let l=0;l<55;l++){
            const t=l/55,x=t*160,y=(row===2?20:101)*t*(angle+.8*t)
            ctx.strokeStyle='hsl('+(79+18*rng())+',39%,'+(18+11*(f/20)+rng()*10)+'%)'
            ctx.lineWidth=3.7
            ctx.beginPath();ctx.moveTo(x,y)
            ctx.lineTo(x+10,y+Math.sin(t*Math.PI)*(l%2?28:-14))
            ctx.stroke()
          }
          ctx.restore()
        }
      }else{
        for(let b=0;b<22;b++){
          const angle=b*2.4,r=Math.sqrt(rng())*(79+38*rng())
          const x=Math.sin(angle)*r,y=Math.cos(angle)*r*(row===2?1:.81)
          for(let l=0;l<165;l++){
            const u=2*Math.PI*rng(),radius=56*Math.sqrt(rng())
            const lum=12+13*rng()+10*b/22-8*Math.cos(u)*radius/56
            ctx.fillStyle='hsl('+(79+33*rng())+',33%,'+lum+'%)'
            ctx.beginPath()
            ctx.ellipse(x+Math.sin(u)*radius,y+Math.cos(u)*radius,3+8*rng(),3+5*rng(),u,0,6.284)
            ctx.fill()
          }
        }
      }
      ctx.restore()
    }
  })
}

// One instanced draw for all visible stands; no new scene node per tree and
// no global list on the GPU. A page replacement never rerolls the forest.
export class IslandTrees{
  readonly mesh:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>
  private atlas:T.Texture
  private matrix=new T.Matrix4()
  constructor(private map:Island,density:T.IUniform<number>,fogTint:T.IUniform<T.Color>){
    const tropic=map==='sanhok'
    this.atlas=tropic?jungle():new T.TextureLoader().load('/art/fir-crowns.webp')
    this.atlas.colorSpace=T.SRGBColorSpace
    const position:number[]=[],uv:number[]=[],index:number[]=[]
    for(let layer=0;layer<3;layer++){
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        position.push(layer===1?0:u-.5,layer===2?.76:v,layer===1?u-.5:layer===2?v-.5:0)
        uv.push(layer+u*.98,v)
      }
      const i=layer*4
      index.push(i,i+1,i+2,i,i+2,i+3)
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(index)
    const material=new T.ShaderMaterial({
      uniforms:{atlas:{value:this.atlas},density,fogTint,tropic:{value:Number(tropic)}},side:T.DoubleSide,
      vertexShader:`
        varying vec3 card;
        varying float fade,variant,lum;
        uniform float density,tropic;
        void main(){
          vec3 root=instanceMatrix[3].xyz;
          vec3 diff=cameraPosition-root;
          variant=mod(floor(root.x*7.+root.z),3.);
          float layer=floor(uv.x);
          float top=smoothstep(.19,.86,normalize(diff).y);
          card=vec3(fract(uv.x)/.98,uv.y,layer);
          lum=(.82+.22*fract(root.z*23.))*(layer>1.5?top:1.-.72*top);
          fade=exp(-dot(diff,diff)*density*density);
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 card;
        varying float fade,variant,lum;
        uniform sampler2D atlas;
        uniform float tropic;
        uniform vec3 fogTint;
        void main(){
          float base=tropic*(variant<.5?.51:.24);
          float v=card.z>1.5?card.y:(card.y-base)/(1.-base);
          vec2 st=vec2((variant+.01+.98*card.x)/3.,card.z>1.5?.002+.196*v:.606-card.z*.4+.388*v);
          vec4 leaf=texture2D(atlas,st);
          bool trunk=card.z<1.5&&abs(card.x-.5)<(${stemRatio}-.015*card.y)&&card.y<.77;
          if(!trunk&&(v<0.||leaf.a*lum<.135))discard;
          // Mip edges blend with transparent black; keep them in the shade
          // colour range rather than giving every crown a black outline.
          vec3 rim=mix(vec3(.043,.066,.036),vec3(.032,.082,.038),tropic);
          vec3 canopy=mix(rim,leaf.rgb,smoothstep(.13,.65,leaf.a))*vec3(.88,1.,.89);
          vec3 color=(trunk&&leaf.a<.3)||v<0.?vec3(.084,.06,.038):canopy*(1.13+.43*card.y);
          gl_FragColor=vec4(mix(fogTint,color,fade),1.);
          #include <colorspace_fragment>
        }`
    })
    this.mesh=new T.InstancedMesh(geometry,material,15000)
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.count=0
    this.mesh.frustumCulled=false
  }
  update(forest:Copse[],keys:Iterable<number>){
    const mesh=this.mesh
    mesh.count=0
    for(const k of keys)for(const t of forest[k]){
      if(mesh.count===mesh.instanceMatrix.count)break
      const w=treeWidth(this.map,t.h)
      this.matrix.makeRotationY(t.angle)
      this.matrix.scale(scale.set(w,t.h,w))
      this.matrix.setPosition(t.x,t.y-.36,t.z)
      mesh.setMatrixAt(mesh.count++,this.matrix)
    }
    mesh.instanceMatrix.clearUpdateRanges()
    if(mesh.count)mesh.instanceMatrix.addUpdateRange(0,16*mesh.count)
    mesh.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.atlas.dispose();this.mesh.material.dispose();this.mesh.geometry.dispose();this.mesh.dispose()
  }
}
const scale=new T.Vector3()
