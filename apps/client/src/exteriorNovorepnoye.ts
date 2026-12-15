import * as T from 'three'
import {exteriorNovorepnoye,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Port=ReturnType<typeof exteriorNovorepnoye>
const steel={'blue-steel':0x517783,'gray-blue':0x687d83,'dull-slate':0x747b75}

function ridgeShade({roof:r,pitch}:Port['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=10
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/count}
  })
}

export function novorepnoyeSite(port=exteriorNovorepnoye()){
  const pieces=port.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const yard={walls:[...port.gantry.parts,...port.cargo.map(c=>c.shell)],floors:[],stairs:[],entry:port.entry}
  const site=surveySite([...pieces,{model:yard,finish:'plaster'}],port.paving,port.clearings,true,port.buildings.flatMap(ridgeShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms,data=sunHeight.value.image.data,n=sunHeight.value.image.width
  const {x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // A compact apron becomes wet dirt and gravel at the margins; it does
  // not use a solid slab or paint the nearby pre-existing road.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step,u=x+1.17*Math.sin(.34*z+x*.203),v=z+.88*Math.sin(.51*x-z*.143)
    let rim=Infinity
    for(const r of port.paving){
      const a=Math.abs(u-r.x)-r.w*.5,b=Math.abs(v-r.z)-r.d*.5
      if(a>3.7||b>3.7)continue
      rim=Math.min(rim,Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(0,Math.max(a,b)))
    }
    const t=Math.max(0,Math.min(1,(3.05-rim)/4.11))
    data[2*(j*n+i)+1]=Math.round(255*t*t*(3-2*t))
  }
  return site
}

function portMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
      float joint(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.32,w+.38*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.09,.62,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
        vec2 uv=abs(n.y)>.65?at:side;
        float dust=texture2D(grit,uv*.31).r;
        float speck=texture2D(stone,uv*.26).g;
        float streak=texture2D(stone,uv*vec2(.24,.071)).r;
        vec3 paint=tint*clamp(.56+1.73*speck+1.42*dust,.52,1.36);
        if(finish<.5){
          float seep=(1.-smoothstep(.023,.78,height+.89*streak))*.54;
          paint=mix(paint,paint*vec3(.59,.62,.53),seep);
          paint*=1.-.25*max(joint(uv.x*.53,.023),joint(uv.y*.73,.016));
          if(n.y<-.64)paint*=.55;
        }else if(finish<1.5){
          vec2 brick=side*vec2(2.88,8.11);
          brick.x+=.5*mod(floor(brick.y),2.);
          float joints=max(joint(brick.x,.066),joint(brick.y,.077));
          paint=mix(paint,vec3(.348,.325,.275),.68*joints);
          float wear=1.-smoothstep(.065,.58,height+.89*streak);
          paint*=1.-.45*wear;
        }else if(finish<2.5){
          vec2 strip=abs(n.x)>abs(n.z)?at.yx:at;
          float rib=strip.x*4.94,roll=.5+.5*cos(rib*6.283);
          paint*=.79+.36*smoothstep(.27,.82,roll)*(1.-smoothstep(.08,.51,fwidth(rib)));
          paint*=1.-.28*joint(strip.x*.61,.031)-.21*joint(strip.y*.49,.020);
          paint=mix(paint,vec3(.182,.102,.062),smoothstep(.091,.261,streak+.41*speck)*.42);
          if(n.y<-.64)paint*=.49;
        }else if(finish<3.5){
          vec2 strip=abs(n.y)>.65?(abs(n.x)>abs(n.z)?at.yx:at):side;
          float rib=strip.x*4.61,fold=.5+.5*cos(rib*6.283);
          paint*=.78+.39*smoothstep(.21,.79,fold)*(1.-smoothstep(.11,.54,fwidth(rib)));
          float salt=smoothstep(.10,.24,streak+.44*speck);
          paint=mix(paint,vec3(.215,.124,.096),salt*.55);
          paint*=.78+.22*smoothstep(.02,.39,height+.27*speck);
        }else{
          paint=mix(paint,vec3(.230,.111,.057),.36*smoothstep(.06,.22,speck+streak));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.235,.263,.287),vec3(.639,.642,.600),.5+.5*n.y);
        vec3 day=paint*(ambient*(1.-.53*shade)+sun*vec3(1.21,1.078,.913)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,day,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function novorepnoyeGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const port=exteriorNovorepnoye(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,indices:number){
    count+=indices
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=0,tilt=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d,tilt)
    mark(mode,cube.index!.count)
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=port.buildings[i]
    if(!b)continue
    const r=b.roof,hall=b.finish==='light-brick'
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,hall?0x747b77:0x737774,2)
        if(f===r&&b.pitch){
          const hip=hippedRoof(f,b.pitch)
          batch.part(hip,0x69797c,f.x,f.y+f.h/2,f.z)
          mark(2,hip.attributes.position.count)
          hip.dispose()
        }
      }else box(f,0xaaa896)
    }
    for(const w of model.walls){
      const size=Math.min(w.w,w.d)
      if(w.kind==='rail')box(w,0x53615e,4)
      else if(w.kind==='column')box(w,hall?0x949187:0xa4a296)
      else if(w.kind==='partition'||size<.2)box(w,0xa4a599)
      else if(w.y>r.y)box(w,0x99998e)
      else if(w.kind==='sill'&&size>.57)box(w,0x907c65)
      else box(w,hall?0xafa18c:0xb1b5a7,hall?1:0)
    }
    for(const t of steps)box(t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.12,h:t.h+.24}:t,0xa9a497)
  }
  level=port.gantry.base
  for(const b of port.gantry.parts)box(b,b.y<level+.67?0x8d8a78:0x7a4e3d,b.y<level+.67?0:4)
  for(const {shell:c,tone} of port.cargo){
    level=c.y-c.h*.5
    box(c,steel[tone],3)
  }
  const shell=count
  for(const [i,{model}] of site.sections.entries()){
    const b=port.buildings[i]
    if(!b)continue
    const r=b.roof,trim=i===0?0x5c6567:0x656d69
    level=b.base
    box({...r,w:r.w+.085,d:r.d+.085,h:.119,y:r.y-.041},trim,4)
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.21)continue
      const across=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h/2
      const sill=model.walls.find(s=>s.kind==='sill'&&s.x===q.x&&s.z===q.z&&Math.abs(s.y-s.h/2-level)<.01)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.34||h>5.10)continue
      function rim(u:number,y:number,a:number,h:number,c:number,color=trim){
        box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?a:c,d:across?c:a,y,h},color,4)
      }
      rim(0,head+.054,w+.19,.108,d+.099)
      if(sill)rim(0,foot-.069,w+.244,.138,d+.183,0xa1a293)
      for(const sign of [-1,1])rim(sign*(w/2+.049),(foot+head)/2,.098,h,d+.085)
    }
  }
  level=port.gantry.base
  const beam=port.gantry.parts.find(b=>b.y+b.h*.5>=port.gantry.top-.025&&b.d>b.w*2)
  if(beam){
    // Fixed corner bracing under the upper beam, well above the aisle.
    const foot=beam.y-beam.h/2
    for(const direction of [-1,1]){
      const x=beam.x,z=beam.z+direction*(beam.d*.5-.67),h=.89,d=Math.min(1.4,beam.d*.15)
      box({x,y:foot-.43,z,w:.13,h:.13,d:Math.hypot(d,h)},0x81543d,4,direction*Math.atan2(h,d))
    }
    box({...beam,w:beam.w+.112,d:beam.d+.09,y:beam.y+.04,h:beam.h*.27},0x583e33,4)
  }
  for(const {shell:c,tone} of port.cargo){
    level=c.y-c.h*.5
    const along=c.w>=c.d
    const base=level,hi=c.y+c.h*.5,iron=0x45595b
    // Fixed container frames; all doors remain visibly shut.
    for(const y of [base+.075,hi-.075])
      box({...c,y,h:.121,w:c.w+.065,d:c.d+.065},iron,4)
    for(const a of [-1,1])for(const b of [-1,1])
      box({x:c.x+a*(c.w*.5-.035),y:c.y,z:c.z+b*(c.d*.5-.035),w:.127,h:c.h-.156,d:.127},steel[tone],4)
    const end=along?c.x+c.w*.5:c.z+c.d*.5,rim=(u:number,y:number,w:number,h:number,d:number,color:number)=>{
      box({x:along?end+.026:c.x+u,y,z:along?c.z+u:end+.026,w:along?d:w,d:along?w:d,h},color,4)
    }
    const width=along?c.d:c.w
    rim(0,c.y,.053,c.h-.22,.067,iron)
    for(const sign of [-1,1])rim(sign*width*.215,c.y,.041,c.h-.34,.091,0x9b9988)
  }
  const mesh=batch.mesh(portMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
