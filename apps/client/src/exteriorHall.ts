import * as T from 'three'
import {exteriorCampHall,exteriorCampOutworks} from '@rift/game'
import {Batch,cube} from './scene/geometry.js'

type Hall=ReturnType<typeof exteriorCampHall>
type Flight=Hall['stairs'][number]
type Box=Pick<Hall['walls'][number],'x'|'y'|'z'|'w'|'h'|'d'>
type Slot={x:number,z:number,w:number,d:number}
type Section=Readonly<{model:Hall,finish:Finish}>
type Finish='red'|'blue'|'rust'|'plaster'|'timber'

// Main courtyard welcomes the player but smaller buildings clear just
// their physical footprint. Distant districts must not move this forest.
export function hallBounds(hall:Hall){
  const solids=[...hall.walls,...hall.floors,...hall.stairs]
  const left=Math.min(...solids.map(b=>b.x-b.w/2)),right=Math.max(...solids.map(b=>b.x+b.w/2))
  const north=Math.min(...solids.map(b=>b.z-b.d/2)),south=Math.max(...solids.map(b=>b.z+b.d/2))
  return {x:(left+right)/2,z:(north+south)/2,w:right-left,d:south-north}
}

export function hallTreeOverlap(bounds:readonly Slot[],x:number,z:number,margin:number){
  return bounds.some(b=>Math.abs(x-b.x)<b.w/2+margin&&Math.abs(z-b.z)<b.d/2+margin)
}
// The walker uses a continuous ramp. Centre each tread on the ramp so
// transitions at either end are at most half a riser from that surface.
export function hallTreads(s:Flight):Box[]{
  const alongX=s.up.endsWith('x'),sign=s.up.startsWith('-')?-1:1
  const count=Math.ceil((s.high-s.low)/.18),rise=(s.high-s.low)/count
  const run=(alongX?s.w:s.d)/count
  return Array.from({length:count},(_,i)=>{
    const offset=sign*(i-(count-1)/2)*run
    const h=rise*(i+.5)
    return {x:s.x+(alongX?offset:0),z:s.z+(alongX?0:offset),y:s.low+(i+.5)*rise-h/2,
      w:alongX?run:s.w,h,d:alongX?s.d:run}
  })
}

// Orthographic depth from the same fixed NW sun as the island. Rasterize
// axis-aligned solids only once. A local 8-bit texture avoids a shadow pass
// over every page of the island and works through the actual window holes.
export function hallSun(boxes:Box[],paving:readonly Slot[]=[],receiverFloor=Infinity,projection:readonly [number,number]=[.74,.47],atlasLimit=768){
  const [sunX,sunZ]=projection
  const bottom=Math.min(receiverFloor,...boxes.map(b=>b.y-b.h/2))-1
  const span=Math.max(...boxes.map(b=>b.y+b.h/2))-bottom+1
  const region=[...boxes,...paving]
  const u=Math.min(...region.map(b=>b.x-b.w/2))-4,v=Math.min(...region.map(b=>b.z-b.d/2))-4
  const size=Math.max(...region.map(b=>Math.max(b.x+b.w/2-u,b.z+b.d/2-v)))+span+4
// Match the old ~20cm penumbra when the outbuildings extend the chart.
  // Bound the texture on low-memory mobile browsers.
  const n=Math.min(atlasLimit,Math.max(384,Math.ceil(size/.23)))
  const step=size/n,depth=new Uint8Array(n*n*2)
  for(const {x,y,z,w,h,d} of boxes){
    const lo=y-bottom-h/2,hi=lo+h
    const x0=x-u-w/2,x1=x0+w,z0=z-v-d/2,z1=z0+d
    const i0=Math.floor((x0+sunX*lo)/step),i1=Math.floor((x1+sunX*hi)/step)
    const j0=Math.floor((z0+sunZ*lo)/step),j1=Math.floor((z1+sunZ*hi)/step)
    for(let j=j0;j<=j1;j++){
      const b=(j+.5)*step
      const top=Math.min(hi,(b-z0)/sunZ),base=Math.max(lo,(b-z1)/sunZ)
      for(let i=i0;i<=i1;i++){
        const a=(i+.5)*step
        const upper=Math.min(top,(a-x0)/sunX)
        if(upper<Math.max(base,(a-x1)/sunX))continue
        const k=2*(j*n+i)
        depth[k]=Math.max(depth[k],Math.round(255*upper/span))
      }
    }
  }
  // G is world-space apron coverage; R still uses the slanted sun axes.
  for(const p of paving){
    const cx=p.x-u,cz=p.z-v,hw=p.w/2,hd=p.d/2,verge=3
    for(let j=Math.floor((cz-hd-verge)/step);j<=Math.ceil((cz+hd+verge)/step);j++){
      for(let i=Math.floor((cx-hw-verge)/step);i<=Math.ceil((cx+hw+verge)/step);i++){
        const rim=Math.max(Math.abs((i+.5)*step-cx)-hw,Math.abs((j+.5)*step-cz)-hd,0)
        const k=2*(j*n+i)+1
        depth[k]=Math.max(depth[k],Math.round(255*Math.max(0,1-rim/verge)))
      }
    }
  }
  const tex=new T.DataTexture(depth,n,n,T.RGFormat)
  tex.needsUpdate=true
  return {tex,origin:new T.Vector3(u,bottom,v),size,span,step}
}

// Reuse the same lookup on the apron and inside the building. Four offset
// taps soften the texels; bias just enough to clear a grazing wall face.
export const hallShadow=`
  uniform sampler2D sunHeight;
  uniform vec3 sunOrigin;
  uniform float sunSize,sunSpan,sunStep;
  uniform vec4 courtyard;
  float occluded(vec2 st,float h){
    return smoothstep(h+.09,h+.29,texture2D(sunHeight,st).r*sunSpan);
  }
  float inShade(vec3 world,vec3 n){
    vec3 p=world-sunOrigin+n*sunStep;
    vec2 uv=(p.xz+vec2(.74,.47)*p.y)/sunSize;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
    vec2 tap=vec2(.6,.24)*sunStep/sunSize;
    return .25*(occluded(uv+tap,p.y)+occluded(uv-tap,p.y)+
      occluded(uv+vec2(tap.y,-tap.x),p.y)+occluded(uv+vec2(-tap.y,tap.x),p.y));
  }
`

const pad=(b:Slot,margin:number)=>({...b,w:b.w+2*margin,d:b.d+2*margin})
const unite=(sites:readonly Slot[]):Slot=>{
  const a=Math.min(...sites.map(b=>b.x-b.w/2)),b=Math.max(...sites.map(b=>b.x+b.w/2))
  const c=Math.min(...sites.map(b=>b.z-b.d/2)),d=Math.max(...sites.map(b=>b.z+b.d/2))
  return {x:(a+b)/2,z:(c+d)/2,w:b-a,d:d-c}
}

/** Build one local geometry batch and atlas without sharing paint choices,
 * reference levels or clearance rectangles between distant districts. */
export function surveySite(parts:readonly Section[],paved:readonly Slot[],cleared:readonly Slot[],river=false,
  shade:readonly Box[]=[],receiverFloor?:number,projection?:readonly [number,number],atlasLimit=768){
  const sections=parts.map(s=>({...s,bounds:hallBounds(s.model),steps:s.model.stairs.flatMap(hallTreads)}))
  const bounds=river?unite(sections.map(s=>s.bounds)):sections[0].bounds
  const sun=hallSun([...sections.flatMap(({model,steps})=>[...model.walls,...model.floors,...steps]),...shade],paved,receiverFloor,projection,atlasLimit)
  const {x,z,w,d}=bounds
  const uniforms={sunHeight:{value:sun.tex},sunOrigin:{value:sun.origin},sunSize:{value:sun.size},
    sunSpan:{value:sun.span},sunStep:{value:sun.step},courtyard:{value:new T.Vector4(x,z,w/2,d/2)}}
  const hall=sections[0].model
  const level=(kind:string)=>Math.min(...hall.floors.filter(b=>b.kind===kind).map(b=>b.y+.5*b.h))
  const low=level('foundation'),high=level('floor')
  const grade=Number.isFinite(low)?low:Math.min(...hall.floors.map(b=>b.y+b.h*.5))
  return {hall,bounds,sections,cleared,uniforms,river,grade,rise:Number.isFinite(high-low)&&high>low?high-low:3.6}
}
export function hallSite(outworks=exteriorCampOutworks()){
  const hall=exteriorCampHall(),models=[hall,...outworks]
  const parts:Section[]=models.map((model,i)=>({model,finish:i===0?'red':outworks[i-1].finish}))
  const cleared=models.map(hallBounds),paved=cleared.map((b,i)=>pad(b,i?1.35:4))
  // Keep the north freight apron and the strip between the two eastern
  // sheds connected. Do not pave across the training site's ring road.
  const north=outworks.filter(b=>b.id.startsWith('north-')&&b.id!=='north-control')
  const east=outworks.filter(b=>b.id.startsWith('east-'))
  for(const yard of [north,east])if(yard.length>1)paved.push(pad(unite(yard.map(hallBounds)),1.65))
  cleared.push(...paved.slice(models.length))
  return surveySite(parts,paved,cleared)
}
export type HallSite=ReturnType<typeof surveySite>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

function hallMaterial(site:HallSite,light:Light,plaster:T.Texture,wood?:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,plaster:{value:plaster},density:light.density,fogTint:light.fogTint,
      grade:{value:site.grade},rise:{value:site.rise},...wood&&{wood:{value:wood}}},
    vertexShader:`
      attribute float surface;
      varying vec3 world,face,tint;
      varying float finish;
      void main(){
        world=position;face=normal;tint=color;finish=surface;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying float finish;
      uniform sampler2D plaster;
      ${wood?'uniform sampler2D wood;':''}
      uniform float density,grade,rise;
      uniform vec3 fogTint;
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 p=abs(n.y)>.5?world.xz:vec2(world.x+world.z,world.y);
        float grain=texture2D(plaster,p*.28).g-.21;
        float stain=texture2D(plaster,p*vec2(.077,.042)).r-.23;
        vec3 paint=tint;
        float y=world.y-grade;
        float floorY=mod(y+.003,rise);
        if(finish>.5&&finish<1.5){
          // Painted upper storey with a ribbed, rain-worn concrete plinth.
          float upper=smoothstep(rise-.05,rise+.05,y+.38+grain*.15);
          paint=mix(paint,vec3(.305,.077,.042),upper);
          float band=1.-smoothstep(.065,.095,abs(floorY-.78+grain*.08));
          paint=mix(paint,vec3(.058,.098,.10),band*.72);
          paint*=.59+.41*smoothstep(.0,.68,floorY+.24*stain);
        }
        if(finish>1.5&&finish<2.5&&n.y>.5){
          // Slab seams disappear once they fall below a screen pixel.
          vec2 q=(world.xz-courtyard.xy)/3.;
          vec2 seam=abs(fract(q+.5)-.5);
          float line=1.-smoothstep(.002,.006,min(seam.x,seam.y));
          paint*=1.-.42*line*(1.-smoothstep(.003,.016,fwidth(q.x)+fwidth(q.y)));
        }
        ${wood?`
          if(finish>2.5&&finish<4.5){
            vec2 board=abs(n.y)>.5?world.xz:vec2(world.x+world.z,world.y);
            // CC0 floor grain and thin, derivative-filtered plank joints.
            vec3 woodgrain=texture2D(wood,board*vec2(.43,.27)).rgb;
            float t=(abs(n.y)>.5?world.z:board.y)*4.1;
            float seam=(1.-smoothstep(.012,.053,abs(fract(t+.5)-.5)))*(1.-smoothstep(.06,.39,fwidth(t)));
            paint*=clamp(.61+woodgrain.g*2.3,.57,1.36)*(1.-seam*.31);
          }
          if(finish>4.5&&abs(n.y)>.5){
            // Painted corrugated metal, low contrast at roof scale.
            float g=(abs(n.x)>.5?world.z:world.x)*3.8;
            float sheet=.5+.5*cos(g*6.2831853);
            paint*=1.-.17*sheet*(1.-smoothstep(.04,.58,fwidth(g)));
          }
        `:''}
        paint*=clamp(1.+grain*2.1+stain*1.28,.45,1.38);
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.259,.234,.209),vec3(.57,.639,.69),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-shade*.47)+sun*vec3(1.13,1.04,.89)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }
    `
  })
}

// One indexed draw. The main structure remains legible from the air; omit
// fine metalwork beyond the distance where it would flicker across pixels.
export function hallGeometry(site:HallSite,light:Light,plaster:T.Texture,wood?:T.Texture){
  const batch=new Batch(),surface:number[]=[]
  const add=(b:Box,tint:number,finish=0)=>{
    batch.box(tint,b.x,b.y,b.z,b.w,b.h,b.d)
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  const exteriorFinish={
    red:{wall:0xb6b1a4,roof:0x797a74},
    blue:{wall:0x969b96,roof:0x626d70},
    rust:{wall:0xa1a196,roof:0x805d4b},
    plaster:{wall:0xa6aea2,roof:0x72746c},
    timber:{wall:0x8c7d69,roof:0x766c64},
  }
  for(const {model,steps,finish} of site.sections){
    const tone=exteriorFinish[finish]
    for(const b of model.floors){
      if(site.river&&b.kind==='roof')add(b,tone.roof,5)
      else if(site.river&&(b.kind==='floor'||finish==='timber'&&b.kind==='foundation'))add(b,0x8d7152,4)
      else add(b,b.kind==='roof'?tone.roof:0x99968b,2)
    }
    for(const b of model.walls){
      const stone=b.kind==='rail'||b.kind==='column'
      if(finish==='timber')add(b,stone?0x665748:tone.wall,3)
      else add(b,stone?0x858579:site.river&&finish==='blue'?0x718983:tone.wall,!stone&&finish==='red'?1:0)
    }
    for(const b of steps)add(b,finish==='timber'?0x897359:0x9c9c91,finish==='timber'?3:0)
  }
  const shell=batch.vertexCount/cube.attributes.position.count*cube.index!.count
  for(const {model,steps,finish} of site.sections){
    const {walls,floors}=model
    for(const b of walls){
      const acrossX=b.w>b.d
      const top=b.y+b.h/2
      const trim=0x4b504c
      if(finish==='red'&&b.kind==='sill')add({...b,y:top-.055,h:.11,w:b.w+(acrossX?0:.04),d:b.d+(acrossX?.04:0)},trim)
      if(b.kind!=='lintel')continue
      // Keep frames entirely over the surrounding solid. The actual width
      // and headroom of a portal match the walker's clearance.
      const head=b.y-b.h/2
      const sill=walls.find(a=>a.kind==='sill'&&a.x===b.x&&a.z===b.z&&a.y+a.h/2<head&&a.y+a.h/2>head-3)
      // Service buildings' high windows already read as deep concrete
      // recesses. Keep only the floor-height entrance casings out here.
      if(sill&&finish!=='red')continue
      const floor=Math.max(...floors.map(f=>f.y+f.h/2).filter(y=>y<head&&y>=head-4))
      const height=head-(sill?sill.y+sill.h/2:Number.isFinite(floor)?floor:head-2.45)
      const coat=site.river?0x50412f:sill?0x455253:0x34494c
      add({...b,y:head+.075,h:.15,w:b.w+(acrossX?.23:.10),d:b.d+(acrossX?.10:.23)},coat)
      for(const side of [-1,1]){
        const post={x:b.x+(acrossX?side*(b.w/2+.05):0),y:head-height/2,
          z:b.z+(acrossX?0:side*(b.d/2+.05)),w:acrossX?.1:b.w+.07,h:height,d:acrossX?b.d+.07:.1}
        add(post,coat)
        if(finish==='red'&&!sill)add({...post,y:head-.34,w:post.w+.012,d:post.d+.012,h:.36},0xd3a54b)
      }
    }
    let i=0
    for(const s of model.stairs){
      const alongX=s.up.endsWith('x'),sign=s.up.startsWith('-')?-1:1
      const count=Math.ceil((s.high-s.low)/.18)
      for(const b of steps.slice(i,i+count)){
        const nose=sign*((alongX?b.w:b.d)/2-.026)
        add({x:b.x-(alongX?nose:0),z:b.z-(alongX?0:nose),y:b.y+b.h/2-.01,
          w:alongX?.052:b.w-.08,d:alongX?b.d-.08:.052,h:.036},site.river?0x695a45:0xc49e58)
      }
      i+=count
    }
  }
  const mesh=batch.mesh(hallMaterial(site,light,plaster,wood))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}

export class FieldHall{
  private view?:ReturnType<typeof hallGeometry>
  private texture?:T.Texture
  private wood?:T.Texture
  constructor(readonly site:HallSite,private light:Light,private build=hallGeometry,
    private local=site.river,private borrowed?:{base:T.Texture,detail:T.Texture}){}
  update(scene:T.Scene,eye:T.Vector3){
    const {x,z}=this.site.bounds
    const distance2=(eye.x-x)**2+(eye.z-z)**2+(eye.y-this.site.grade)**2
    // A release band avoids uploading the district again while hovering
    // at the streaming boundary. The terrain shadow atlas is independent.
    const reach=this.local?(this.view?650:610):(this.view?2050:1900)
    if(distance2>reach**2){
      this.unload()
      return
    }
    if(!this.view){
      const load=(file:string)=>{
        const texture=new T.TextureLoader().load('/art/'+file+'.jpg')
        texture.colorSpace=T.SRGBColorSpace
        texture.wrapS=texture.wrapT=T.RepeatWrapping
        texture.anisotropy=4
        return texture
      }
      // If a district can use the existing island maps, the terrain owns
      // both textures across all unloads; only free our own loaders below.
      const base=this.borrowed?.base??(this.texture=load('rough_plaster_broken_diff_1k'))
      if(this.local&&!this.borrowed)this.wood=load('old_wooden_floor_01_diff_1k')
      this.view=this.build(this.site,this.light,base,this.borrowed?.detail??this.wood)
      scene.add(this.view.mesh)
    }
    const {mesh,shell}=this.view
    mesh.geometry.setDrawRange(0,distance2<270**2?Infinity:shell)
  }
  private unload(){
    if(this.view){
      this.view.mesh.removeFromParent()
      this.view.mesh.geometry.dispose()
      this.view.mesh.material.dispose()
      this.view=undefined
    }
    this.texture?.dispose()
    this.texture=undefined
    this.wood?.dispose()
    this.wood=undefined
  }
  dispose(){
    this.unload()
    this.site.uniforms.sunHeight.value.dispose()
  }
}
