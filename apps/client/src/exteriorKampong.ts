import * as T from 'three'
import {exteriorKampong,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Lane=ReturnType<typeof exteriorKampong>

function roofShade({roof:r,pitch}:Lane['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=9
  return Array.from({length:count},(_,i)=>{
    const f=(i+.5)/count
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*f,w:r.w*(1-f)+2*a*f,d:r.d*(1-f)+2*c*f,h:h/count}
  })
}

export function kampongSite(village=exteriorKampong()){
  const parts=village.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'timber' as const}))
  const site=surveySite(parts,village.paving,village.clearings,true,village.buildings.flatMap(roofShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // A few earthen strips along the path, without welding the old road
  // onto a new courtyard or adding another grading height field.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.59*Math.sin(.35*z+.143*x)+.25*Math.sin(.96*z-.73*x)
    const v=z+.71*Math.sin(.37*x-.19*z)+.18*Math.sin(.41*x+1.05*z)
    let rim=Infinity
    for(const q of village.paving){
      const a=Math.abs(u-q.x)-q.w*.5,b=Math.abs(v-q.z)-q.d*.5
      if(a>2.75||b>2.75)continue
      rim=Math.min(rim,Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(0,Math.max(a,b)))
    }
    const f=Math.max(0,Math.min(1,(2.04-rim)/3.00))
    data[2*(j*n+i)+1]=Math.round(208*f*f*(3-2*f))
  }
  return site
}

function laneMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint},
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
      uniform float density;
      uniform vec3 fogTint;
      float groove(float v,float w){
        float px=fwidth(v);
        return (1.-smoothstep(w*.27,w+.37*px,abs(fract(v+.5)-.5)))*(1.-smoothstep(.094,.57,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float levelY=world.y-level;
        vec2 vertical=vec2(abs(n.x)>abs(n.z)?at.y:at.x,levelY);
        vec2 uv=abs(n.y)>.62?at:vertical;
        float grains=texture2D(stone,uv*.31).r;
        float chip=texture2D(grit,uv*.411).g;
        float moss=texture2D(stone,uv*vec2(.115,.083)+vec2(.22,.46)).r;
        float streak=texture2D(stone,uv*vec2(.29,.066)).g;
        vec3 paint=tint*clamp(.57+1.95*grains+1.33*chip,.53,1.37);
        if(finish<.5){
          float damp=1.-smoothstep(.02,.99,levelY+.63*streak+1.32*moss);
          paint=mix(paint,paint*vec3(.55,.62,.52),.61*damp);
          paint*=.84+.28*smoothstep(.05,.226,grains+.38*chip);
          if(n.y<-.68)paint*=.59;
        }else if(finish<1.5){
          // Silver-grey weathered planks, independent directional grain
          // and broad moisture runs rather than painted discrete boxes.
          vec2 board=vertical*vec2(.31,5.34);
          board.x+=.57*mod(floor(board.y),2.);
          float shade=fract(sin(floor(board.y)*1.79+floor(board.x)*7.39)*42.1);
          float grain=texture2D(grit,vec2(vertical.x*.095,vertical.y*2.43)).r;
          paint*=.67+1.38*grain+.16*shade;
          paint*=1.-.54*groove(board.y,.065)-.27*groove(board.x,.016);
          paint=mix(paint,paint*vec3(.51,.61,.45),.46*smoothstep(.08,.228,moss+.33*streak));
        }else if(finish<2.5){
          // Roof rib frequency disappears below a pixel, and the fixed
          // upper roof and lower awning retain different iron wear tones.
          vec2 sheet=abs(n.x)>.028?at.yx:at;
          float rib=sheet.x*5.20,curl=.5+.5*cos(rib*6.283185);
          paint*=.78+.35*smoothstep(.18,.84,curl)*(1.-smoothstep(.10,.51,fwidth(rib)));
          paint*=1.-.24*groove(sheet.x*.69,.026)-.17*groove(sheet.y*.57,.025);
          paint=mix(paint,vec3(.195,.122,.087),.48*smoothstep(.104,.224,streak+.58*grains));
          paint*=1.-.19*smoothstep(.124,.229,moss+.23*chip);
          if(n.y<-.64)paint*=.56;
        }else if(finish<3.5){
          vec2 plan=at*vec2(4.94,.46);
          plan.y+=.53*mod(floor(plan.x),2.);
          if(n.y>.58)paint*=1.-.48*groove(plan.x,.061)-.28*groove(plan.y,.028);
          if(n.y<-.66)paint*=.64;
        }else if(finish<4.5){
          paint=mix(paint,vec3(.183,.121,.085),.33*smoothstep(.077,.22,grains+.42*streak));
        }else if(finish<5.5){
          // A stilt is one upright timber, not a stack of wall boards.
          float fibre=texture2D(stone,vertical*vec2(2.91,.087)).r;
          paint*=.72+1.27*fibre;
          paint=mix(paint,paint*vec3(.48,.57,.43),.45*smoothstep(.091,.226,moss+.36*streak));
        }else{
          // Each tread is a long single board; keep the breadth but let
          // shallow grain run the same way as the visible nosing.
          float grain=texture2D(grit,at*vec2(.094,1.73)).r;
          paint*=.76+1.13*grain;
          if(n.y<-.55)paint*=.76;
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.261,.281,.278),vec3(.629,.647,.604),.5+.5*n.y);
        vec3 color=paint*(ambient*(1.-.48*shade)+sun*vec3(1.17,1.05,.899)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,color,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function kampongGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const village=exteriorKampong(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of village.buildings.entries()){
    const {model,steps}=site.sections[i],timber=b.finish==='brush-timber',r=b.roof
    const wall=timber?0x908576:0xa4aaa0,base=timber?0x8e7b62:0x8e8f7d
    level=b.base
    for(const q of model.floors){
      if(q.kind==='roof'){
        box(q,timber?0x6b6153:0x7c7f7a,q===r?4:2)
        if(q===r&&b.pitch){
          const hip=hippedRoof(q,b.pitch)
          batch.part(hip,timber?0x706b61:0x747c7a,q.x,q.y+q.h*.5,q.z)
          mark(2,hip.attributes.position.count)
          hip.dispose()
        }
      }else if(timber&&q.kind==='floor')box(q,0x958067,3)
      else box(q,base)
    }
    for(const q of model.walls){
      if(q.kind==='rail')box(q,timber?0x5a5449:0x646f64,4)
      else if(q.kind==='column')box(q,timber?0x746552:0x949689,timber?5:0)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.53)box(q,0x88806c,timber?3:0)
      else if(q.kind==='partition')box(q,timber?0x9e8d75:0x919385,timber?1:0)
      else box(q,wall,timber?1:0)
    }
    for(const t of steps){
      const y=t.y+t.h*.5
      const tread=timber?{...t,h:.103,y:y-.0515}:y<=level+1e-5?{...t,y:t.y-.105,h:t.h+.21}:t
      box(tread,timber?0x99846a:0xa59d87,timber?6:0)
    }
  }
  const shell=count
  for(const [i,b] of village.buildings.entries()){
    const {model}=site.sections[i],timber=b.finish==='brush-timber',r=b.roof
    const trim=timber?0x5a5145:0x5f6e63
    level=b.base
    box({...r,w:r.w+.081,d:r.d+.081,h:.116,y:r.y-.039},trim,4)
    for(const q of model.walls){
      if(timber&&q.kind==='column'){
        box({...q,y:q.y+q.h*.5-.078,h:.156,w:q.w+.073,d:q.d+.073},0x665946,4)
        continue
      }
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.2)continue
      const exterior=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.32||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.32
      if(!exterior)continue
      const along=q.w>q.d,span=Math.max(q.w,q.d),thick=Math.min(q.w,q.d),head=q.y-q.h*.5
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h*.5-level)<.012)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.35||h>3.95)continue
      const rim=(u:number,y:number,w:number,h:number,d:number,color=trim)=>
        box({x:q.x+(along?u:0),z:q.z+(along?0:u),w:along?w:d,d:along?d:w,y,h},color,4)
      rim(0,head+.054,span+.194,.108,thick+.098)
      if(sill)rim(0,foot-.057,span+.237,.114,thick+.173,timber?0x82796c:0x929a8d)
      for(const k of [-1,1])rim(k*(span*.5+.05),(head+foot)*.5,.095,h,thick+.081)
      // A thin support above the road-facing open shutter. The sill and
      // lintel trim stay above or alongside the actual opening.
      if(!timber&&!sill&&span>2.68)rim(0,head+.163,span+.34,.094,thick+.11,0x77786d)
    }
    if(timber)for(const q of model.stairs){
      const along=q.up.endsWith('x'),dir=q.up.startsWith('-')?-1:1
      const run=along?q.w:q.d,rise=q.high-q.low,span=Math.hypot(run,rise)
      const tilt=Math.atan2(dir*rise,run),off=(along?q.d:q.w)*.37
      for(const k of [-1,1]){
        batch.box(0x675645,q.x+(along?0:k*off),(q.high+q.low)*.5-.142,q.z+(along?k*off:0),
          along?span:.165,.19,along?.165:span,along?0:-tilt,0,along?tilt:0)
        mark(4,cube.index!.count)
      }
    }
  }
  const mesh=batch.mesh(laneMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
