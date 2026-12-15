import * as T from 'three'
import {exteriorHospital,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
const inBox=(a:Box,b:Box)=>Math.abs(a.x-b.x)<b.w*.5+.17&&Math.abs(a.z-b.z)<b.d*.5+.17

export function hospitalSite(town=exteriorHospital()){
  const parts=[...town.buildings,town.connector].map(b=>{
    const top=b.roof.y+b.roof.h*.5
    // Interior guards are bars, but the raised strip around the roof is
    // solid concrete: use the same shared obstacle and visible outline.
    const walls=b.walls.flatMap(q=>q.y-q.h*.5>=top-.05?[q]:dockRail(q))
    return {model:{...b,walls},finish:'plaster' as const}
  })
  const trim={walls:[...town.edging],floors:[],stairs:[],entry:town.entry}
  const site=surveySite([...parts,{model:trim,finish:'plaster'}],town.paving,town.clearings,true,[],0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // Existing terrain chart holds the small exposed concrete court; both
  // old roads and the far terrain remain native to the old world renderer.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.60*Math.sin(.235*z+.147*x)+.24*Math.sin(.72*z-.43*x)
    const v=z+.52*Math.sin(.317*x-.201*z)+.25*Math.sin(.59*x+.87*z)
    let rim=Infinity
    for(const q of town.paving){
      const a=Math.abs(u-q.x)-q.w*.5,b=Math.abs(v-q.z)-q.d*.5
      if(a>3.15||b>3.15)continue
      rim=Math.min(rim,Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(0,Math.max(a,b)))
    }
    const f=Math.max(0,Math.min(1,(2.10-rim)/3.19))
    data[2*(j*n+i)+1]=Math.round(214*f*f*(3-2*f))
  }
  return site
}

function ridgeMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
      float seam(float q,float w){
        float px=fwidth(q);
        return (1.-smoothstep(w*.38,w+.33*px,abs(fract(q+.5)-.5)))*(1.-smoothstep(.105,.61,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float h=world.y-level;
        vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,h);
        vec2 uv=abs(n.y)>.63?at:side;
        float grain=texture2D(stone,uv*.318).r;
        float dust=texture2D(grit,uv*.374).g;
        float drip=texture2D(stone,uv*vec2(.42,.071)).g;
        float damp=texture2D(stone,uv*.081+vec2(.26,.51)).r;
        vec3 paint=tint*clamp(.59+1.87*grain+1.31*dust,.57,1.34);
        if(finish<.5){
          float stain=smoothstep(.075,.23,drip+.52*damp);
          paint*=.92+.18*smoothstep(.031,.228,grain+.44*dust)-.25*stain;
          float lower=1.-smoothstep(.67,.71,h);
          float primer=clamp(1.-.67*smoothstep(.11,.21,grain+.18*drip),.36,1.);
          paint=mix(paint,vec3(.258,.153,.112)*(.84+.29*damp),lower*primer*.52);
          float seep=1.-smoothstep(.04,.42,h+.86*damp);
          paint*=1.-.36*seep;
          paint*=1.-.17*max(seam(side.x*.45,.019),seam(side.y*.708,.016));
        }else if(finish<1.5){
          float stain=smoothstep(.118,.231,drip+.36*damp);
          paint*=.82+.26*smoothstep(.015,.194,grain+.23*dust)-.15*stain;
          paint*=1.-.18*max(seam(uv.x*.62,.021),seam(uv.y*.65,.016));
          float curb=1.-smoothstep(.048,.74,h+.72*damp);
          paint=mix(paint,paint*vec3(.56,.68,.56),curb*.63);
        }else if(finish<2.5){
          vec2 tread=uv*vec2(.71,.82);
          paint*=1.-.24*max(seam(tread.x,.024),seam(tread.y,.025));
          paint=mix(paint,vec3(.221,.199,.152),.21*smoothstep(.065,.203,damp+.35*dust));
          if(n.y<-.57)paint*=.68;
        }else if(finish<3.5){
          // Felt roofing and subtle patch lines have no extra geometry or
          // raised ledge. The visible sill/cap follows the shared slab.
          vec2 pitch=at*vec2(.42,.62);
          pitch.x+=.50*mod(floor(pitch.y),2.);
          paint*=1.-.23*max(seam(pitch.x,.027),seam(pitch.y,.025));
          paint*=.83+.25*smoothstep(.072,.238,damp+.39*dust);
          if(n.y<-.58)paint*=.56;
        }else{
          paint=mix(paint,vec3(.159,.116,.081),.33*smoothstep(.09,.225,grain+.47*drip));
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.242,.261,.268),vec3(.668,.652,.619),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.52*shade)+sun*vec3(1.19,1.096,.939)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function hospitalGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const town=exteriorHospital(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,length:number){
    count+=length
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=1){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  const compare=[...town.buildings,town.connector]
  for(const [i,b] of compare.entries()){
    const {model,steps}=site.sections[i],main=i===0,bridge=i===2,r=b.roof
    const above=r.y+r.h*.5
    const center=town.buildings[i],base=center?.base??Math.min(town.buildings[0].base,town.buildings[1].base)
    const pale=main?0xb6aba2:bridge?0xb2b5a9:0xc0c0af
    level=base
    for(const q of model.floors){
      if(q.kind==='roof')box(q,q===r?(main?0x777875:0x7d817b):0x6c6d65,3)
      else if(q.kind==='foundation')box(q,0x8e8b7b,2)
      else box(q,main?0xaaa296:0xa1a198,2)
    }
    for(const q of model.walls){
      if(q.y-q.h*.5>=above-.09&&inBox(q,r))box(q,0x9c968b,1)
      else if(q.kind==='rail')box(q,0x5c6462,4)
      else if(q.kind==='column')box(q,main?0x9a9689:0xa8a69a,1)
      else if(q.kind==='partition'||q.kind==='lintel'&&Math.min(q.w,q.d)<.21)box(q,0x9e9b90,1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.57)box(q,0x92877b,2)
      else box(q,pale,main?0:1)
    }
    for(const t of steps){
      const top=t.y+t.h*.5,below=top<=base+.001
      box(below?{...t,y:t.y-.106,h:t.h+.212}:t,0xa4a092,2)
    }
  }
  for(const b of town.edging){
    level=b.y-b.h*.5
    box(b,0xa19a87,2)
  }
  const shell=count
  for(const [i,b] of compare.entries()){
    const {model}=site.sections[i],r=b.roof,top=r.y+r.h*.5
    const spec=town.buildings[i],base=spec?.base??Math.min(town.buildings[0].base,town.buildings[1].base)
    const finish=i===0?0x61716f:0x6b7771
    level=base
    box({...r,w:r.w+.107,d:r.d+.107,h:.113,y:r.y-.063},i===0?0x827970:0x858c84,4)
    for(const q of model.walls){
      if((q.kind==='rail'||q.kind==='sill'&&Math.min(q.w,q.d)<.22)&&q.y-q.h*.5>=top-.05&&inBox(q,r)){
        // Shape the arris immediately below the shared top, rather than
        // raise the roof support or invent a lip that blocks an opening.
        box({...q,w:q.w+.062,d:q.d+.062,h:.116,y:q.y+q.h*.5-.062},0xb7ac9e,2)
        continue
      }
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.21)continue
      const ext=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.35||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.35
      if(!ext)continue
      const along=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h*.5
      level=spec?.upper!==undefined&&head>spec.upper+.43?spec.upper:base
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h*.5-level)<.014)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.33||h>3.95)continue
      const rim=(u:number,y:number,a:number,h:number,dep:number,coat=finish)=>
        box({x:q.x+(along?u:0),z:q.z+(along?0:u),w:along?a:dep,d:along?dep:a,y,h},coat,4)
      rim(0,head+.061,w+.21,.121,d+.114)
      if(sill)rim(0,foot-.062,w+.277,.124,d+.205,i===0?0xb3ad9d:0x969f90)
      for(const k of [-1,1])rim(k*(w*.5+.042),(head+foot)*.5,.082,h,d+.091)
    }
  }
  const mesh=batch.mesh(ridgeMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
