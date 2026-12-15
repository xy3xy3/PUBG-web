import * as T from 'three'
import {exteriorMylta,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Village=ReturnType<typeof exteriorMylta>

function roofShade({roof:r,pitch}:Village['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=9
  return Array.from({length:count},(_,i)=>{
    const f=(i+.5)/count
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*f,w:r.w*(1-f)+2*a*f,d:r.d*(1-f)+2*c*f,h:h/count}
  })
}

export function myltaTownSite(village=exteriorMylta()){
  const parts=village.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const curb={walls:[...(village.edging??[])],floors:[],stairs:[],entry:village.entry}
  const district=curb.walls.length?[...parts,{model:curb,finish:'plaster' as const}]:parts
  const site=surveySite(district,village.paving,village.clearings,true,village.buildings.flatMap(roofShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // The dry court is a footprint on the local ground chart only. Faded
  // gravel shoulders stop at the grass: no water or terrain edit.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.60*Math.sin(.276*z+.194*x)+.25*Math.sin(.82*z-.41*x)
    const v=z+.62*Math.sin(.33*x-.161*z)+.21*Math.sin(.63*x+z*.87)
    let r=Infinity
    for(const p of village.paving){
      const a=Math.abs(u-p.x)-p.w*.5,b=Math.abs(v-p.z)-p.d*.5
      if(a>3.16||b>3.16)continue
      r=Math.min(r,Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(0,Math.max(a,b)))
    }
    const t=Math.max(0,Math.min(1,(2.08-r)/3.09))
    data[2*(j*n+i)+1]=Math.round(212*t*t*(3-2*t))
  }
  return site
}

function laneMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture,row:number){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint,paintLine:{value:row}},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish,level;
      varying vec3 world,face,tint;
      uniform sampler2D stone,grit;
      uniform float density,paintLine;
      uniform vec3 fogTint;
      float seam(float q,float w){
        float px=fwidth(q);
        return (1.-smoothstep(w*.36,w+.37*px,abs(fract(q+.5)-.5)))*(1.-smoothstep(.098,.61,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float h=world.y-level;
        vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,h);
        vec2 uv=abs(n.y)>.64?at:side;
        float coarse=texture2D(stone,uv*.355).r;
        float chalk=texture2D(grit,uv*.412).g;
        float run=texture2D(stone,uv*vec2(.340,.067)).g;
        float seep=texture2D(stone,uv*.112+vec2(.24,.63)).r;
        vec3 paint=tint*clamp(.63+1.79*coarse+1.29*chalk,.52,1.33);
        if(finish<.5){
          // Old red masonry and pale repairs use the same geometry. One
          // east shop differs subtly from its mate even at the far LOD.
          vec2 brick=side*vec2(2.91,7.24);
          brick.x+=.5*mod(floor(brick.y),2.);
          float joints=max(seam(brick.x,.067),seam(brick.y,.079));
          float east=smoothstep(-.12,.12,world.x-paintLine);
          vec3 tone=mix(vec3(1.03,.86,.77),vec3(.96,1.05,.97),east);
          paint*=tone;
          paint=mix(paint,vec3(.277,.250,.212),.55*joints);
          float repair=smoothstep(.116,.254,seep+.51*run);
          paint=mix(paint,vec3(.370,.295,.227),.38*repair);
          paint*=.60+.40*smoothstep(.017,.64,h+.75*seep);
        }else if(finish<1.5){
          // Sun-faded washed plaster, desaturated while retaining broad
          // regions of warm clay below the roof lip.
          float worn=smoothstep(.103,.249,seep+.46*run);
          paint=mix(paint,paint*vec3(.68,.59,.46),.44*worn);
          paint*=.87+.24*smoothstep(.089,.227,coarse+.41*chalk);
          paint*=1.-.11*max(seam(uv.x*.53,.018),seam(uv.y*.69,.023));
        }else if(finish<2.5){
          float damp=1.-smoothstep(.032,.95,h+.84*seep+.38*run);
          vec2 stoneBed=side*vec2(2.11,4.08);
          stoneBed.x+=.44*mod(floor(stoneBed.y),2.);
          float relief=max(seam(stoneBed.x,.044),seam(stoneBed.y,.056));
          paint=mix(paint,vec3(.292,.269,.217),.37*relief*damp);
          paint*=1.-.44*damp;
          paint*=.86+.28*smoothstep(.04,.227,coarse+.59*chalk);
        }else if(finish<3.5){
          vec2 p=abs(n.x)>.03?at.yx:at;
          vec2 panel=p*vec2(2.66,4.26);
          panel.x+=.49*mod(floor(panel.y),2.);
          paint*=1.-.28*seam(panel.x,.055)-.31*seam(panel.y,.061);
          paint=mix(paint,vec3(.203,.137,.088),.48*smoothstep(.102,.25,run+.39*chalk));
          if(n.y<-.65)paint*=.55;
        }else if(finish<4.5){
          vec2 slab=uv*vec2(.68,.59);
          paint*=1.-.19*max(seam(slab.x,.029),seam(slab.y,.027));
          paint*=.83+.23*smoothstep(.061,.23,seep+.52*chalk);
          if(n.y<-.57)paint*=.59;
        }else{
          paint=mix(paint,vec3(.162,.119,.080),.35*smoothstep(.085,.235,coarse+.43*run));
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.246,.266,.284),vec3(.659,.654,.615),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.51*shade)+sun*vec3(1.197,1.085,.924)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function myltaTownGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const village=exteriorMylta(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=2){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of village.buildings.entries()){
    const {model,steps}=site.sections[i],shop=b.finish==='warm-shop-row',r=b.roof
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,shop&&f!==r?0x737a6d:0x87817a,4)
        if(f===r&&b.pitch){
          const g=hippedRoof(f,b.pitch)
          batch.part(g,0x777d76,f.x,f.y+f.h*.5,f.z)
          mark(3,g.attributes.position.count)
          g.dispose()
        }
      }else box(f,f.kind==='floor'?0x9e9787:0x8d8878,4)
    }
    for(const q of model.walls){
      const upper=b.upper!==undefined&&q.y-q.h*.5>=b.upper-.10
      level=upper?b.upper!:b.base
      const exterior=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.37||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.37
      if(q.y-q.h*.5>=r.y+r.h*.5-.07)box(q,0x9d8f80,1)
      else if(q.kind==='rail')box(q,0x5f6660,5)
      else if(q.kind==='column')box(q,shop?0x887c6d:0x9d9e87,2)
      else if(q.kind==='partition'||!exterior)box(q,shop?0xa3a28e:0xa7a290,1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.53)box(q,0x93836e,4)
      else box(q,shop?(upper?0xb7a186:0xa77762):0xc6bfa6,shop?(upper?1:0):2)
    }
    level=b.base
    for(const t of steps)box(t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.095,h:t.h+.19}:t,0xa4a094,4)
  }
  for(const q of village.edging??[]){
    level=q.y-q.h*.5
    box(q,0x968a73,2)
  }
  const shell=count
  for(const [i,b] of village.buildings.entries()){
    const {model}=site.sections[i],shop=b.finish==='warm-shop-row',r=b.roof
    level=b.base
    box({...r,w:r.w+.089,d:r.d+.089,h:.119,y:r.y-.036},shop?0x635e55:0x57645e,5)
    if(shop&&b.upper!==undefined){
      const {x,z,w,d}=b.bounds,y=b.upper-.092
      for(const k of [-1,1]){
        box({x,z:z+k*(d*.5+.024),y,w,h:.153,d:.073},0xad9a82,1)
        box({x:x+k*(w*.5+.027),z,y,w:.071,h:.153,d:d-.063},0xad9a82,1)
      }
    }
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.21)continue
      const ext=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.36||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.36
      if(!ext)continue
      const along=q.w>q.d,span=Math.max(q.w,q.d),thick=Math.min(q.w,q.d),head=q.y-q.h*.5
      level=b.upper!==undefined&&head>b.upper+.43?b.upper:b.base
      const sill=model.walls.find(v=>v.kind==='sill'&&Math.abs(v.y-v.h*.5-level)<.011&&v.x===q.x&&v.z===q.z)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.33||h>3.95)continue
      const coat=shop?(q.x<b.bounds.x?0x52625b:0x686556):0x687264
      const rim=(u:number,y:number,w:number,h:number,d:number,colour=coat)=>
        box({x:q.x+(along?u:0),z:q.z+(along?0:u),w:along?w:d,d:along?d:w,y,h},colour,5)
      rim(0,head+.052,span+.184,.104,thick+.096)
      if(sill)rim(0,foot-.064,span+.232,.128,thick+.18,shop?0x928271:0xaaab94)
      for(const k of [-1,1])rim(k*(span*.5+.05),(foot+head)*.5,.094,h,thick+.081)
    }
  }
  const row=village.buildings[0].bounds.x
  const mesh=batch.mesh(laneMaterial(site,light,stone,grit,row))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
