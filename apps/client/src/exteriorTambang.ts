import * as T from 'three'
import {exteriorTambang,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Town=ReturnType<typeof exteriorTambang>

function roofShade({roof:r,pitch}:Town['buildings'][number]):Box[]{
  if(!pitch)return []
  const n=10,{h,a,c}=pitch
  return Array.from({length:n},(_,i)=>{
    const t=(i+.5)/n
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/n}
  })
}

export function tambangSite(town=exteriorTambang()){
  const pieces=town.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'timber' as const}))
  // Empty chart pixels must remain below the low neighboring hill and
  // existing lower road rather than acting like a flat shadow receiver.
  const site=surveySite(pieces,town.paving,town.clearings,true,town.buildings.flatMap(roofShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // Native uneven yard, with interruptions along the old grassy margins.
  // No replacement dirt mesh or rewrite of the island's road channel.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.47*Math.sin(z*.293+x*.157)+.16*Math.sin(z*.87-x*.49)
    const v=z+.42*Math.sin(x*.208-z*.26)+.11*Math.sin(x*.81+z*.71)
    let value=0
    for(const q of town.paving){
      const edge=Math.max(Math.abs(u-q.x)-q.w*.5,Math.abs(v-q.z)-q.d*.5)
      const t=Math.max(0,Math.min(1,(1.82-edge)/2.39))
      const openings=.88+.12*Math.sin(x*.38+z*.19+.68*Math.sin(z*.77))
      value=Math.max(value,t*t*(3-2*t)*255*openings)
    }
    data[2*(j*n+i)+1]=Math.round(value)
  }
  return site
}

function hamletMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
        return (1.-smoothstep(w*.35,w+.46*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.092,.55,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float h=world.y-level;
        vec2 panel=vec2(abs(n.x)>abs(n.z)?at.y:at.x,h);
        vec2 uv=abs(n.y)>.64?at:panel;
        float stoneGrain=texture2D(stone,uv*.328).r;
        float dust=texture2D(grit,uv*.441).g;
        float aged=texture2D(stone,uv*vec2(.214,.099)+vec2(.29,.67)).g;
        float rough=texture2D(stone,uv*.077+vec2(.66,.22)).r;
        vec3 paint=tint*clamp(.62+1.79*stoneGrain+1.08*dust,.55,1.44);
        if(finish<.5){
          // Upright smoked boards and small staggered cross-splices.
          // Dirt/bleaching varies without an external wood-board atlas.
          float strip=panel.x*5.41;
          float seed=fract(sin(floor(strip)*3.1391)*218.274);
          float fibre=texture2D(grit,vec2(panel.x*2.21,panel.y*.105)).r;
          float joints=joint(strip,.068)+.48*joint(panel.y*.403+seed,.021);
          paint*=.67+1.41*fibre+.19*seed-.38*joints;
          paint=mix(paint,paint*vec3(.59,.62,.58),.58*(1.-smoothstep(.06,.97,h+.53*rough+.78*aged)));
        }else if(finish<1.5){
          float algae=1.-smoothstep(.08,.94,h+1.17*aged+.44*rough);
          float scars=smoothstep(.092,.251,rough+.26*dust);
          float wear=smoothstep(.115,.231,aged+.44*dust);
          paint=mix(paint,paint*vec3(.53,.61,.51),.55*algae);
          paint=mix(paint,paint*vec3(.78,.67,.54),.43*wear);
          paint*=.86+.27*scars;
        }else if(finish<2.5){
          vec2 p=(abs(n.x)>abs(n.z))?at.yx:at;
          float x=p.x*5.39,fold=.5+.5*cos(x*6.283185);
          float sheetTone=fract(sin(floor(p.x*.59)*.47+floor(p.y*.68)*7.23)*497.9);
          float grime=smoothstep(.114,.27,aged+.41*dust+.28*rough);
          paint*=.74+.31*smoothstep(.12,.79,fold)*(1.-smoothstep(.10,.56,fwidth(x)))+.18*sheetTone;
          paint*=1.-.24*joint(p.x*.59,.027)-.14*joint(p.y*.68,.027);
          paint=mix(paint,paint*vec3(.94,.77,.65),.48*grime);
          if(n.y<-.58)paint*=.62;
        }else if(finish<3.5){
          float board=at.y*4.19;
          float seed=fract(sin(floor(board)*2.235)*15.1);
          float grain=texture2D(grit,vec2(at.x*.102,at.y*1.89)).r;
          paint*=.72+1.21*grain+.16*seed-.45*joint(board,.058);
          if(n.y<-.56)paint*=.58;
        }else{
          float grain=texture2D(grit,panel*vec2(2.73,.092)).r;
          paint*=.75+1.35*grain;
          paint=mix(paint,paint*vec3(.65,.70,.57),.41*smoothstep(.108,.239,aged+.45*rough));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.243,.278,.279),vec3(.658,.669,.628),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.47*shade)+sun*vec3(1.185,1.094,.929)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function tambangGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const town=exteriorTambang(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,indices:number){
    count+=indices
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=1){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of town.buildings.entries()){
    const {model,steps}=site.sections[i],warm=b.finish==='smoked-timber'
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,warm?0x655b4e:0x686b66,4)
        if(f===b.roof&&b.pitch){
          const hip=hippedRoof(f,b.pitch,b.pitch.a>0)
          batch.part(hip,warm?0x7f786b:0x777e80,f.x,f.y+f.h*.5,f.z)
          mark(2,hip.attributes.position.count);hip.dispose()
        }
      }else if(f.kind==='floor'&&warm)box(f,0x8f765c,3)
      else box(f,warm?0x8c8271:0x99968c)
    }
    for(const q of model.walls){
      if(q.kind==='rail'||q.kind==='column')box(q,warm?0x635746:0x777366,warm?4:1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.55)box(q,warm?0x88745e:0x8c8374,warm?3:1)
      else if(q.kind==='partition')box(q,warm?0x8b7e6b:0x98958a,warm?0:1)
      else box(q,warm?0x817461:0xa7a69a,warm?0:1)
    }
    for(const t of steps)box(t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.077,h:t.h+.154}:t,warm?0x90806a:0x9b9787)
  }
  const shell=count
  for(const [i,b] of town.buildings.entries()){
    const {model}=site.sections[i],warm=b.finish==='smoked-timber',r=b.roof
    level=b.base
    const edge=warm?0x655848:0x6f716a
    box({...r,w:r.w+.085,d:r.d+.085,h:.104,y:r.y-.044},edge,4)
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.19)continue
      const outside=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.36||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.36
      if(!outside)continue
      const across=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h*.5
      const sill=model.walls.find(v=>v.kind==='sill'&&Math.abs(v.x-q.x)<.01&&Math.abs(v.z-q.z)<.01&&Math.abs(v.y-v.h*.5-level)<.012)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.37||h>3.6)continue
      const trim=(u:number,y:number,a:number,h:number,c:number,coat=edge)=>
        box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?a:c,d:across?c:a,y,h},coat,4)
      trim(0,head+.045,w+.154,.09,d+.073)
      // Weathered pale lintel and sill remain outside the open view.
      if(sill)trim(0,foot-.051,w+.201,.102,d+.148,warm?0x9b8a70:0x9d9a87)
      trim(-(w+.074)*.5,(head+foot)*.5,.073,h,d+.071)
      trim((w+.074)*.5,(head+foot)*.5,.073,h,d+.071)
    }
  }
  const mesh=batch.mesh(hamletMaterial(site,light,stone,grit))
  mesh.castShadow=mesh.receiveShadow=false
  mesh.geometry.setAttribute('surface',new T.Float32BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  return {mesh,shell}
}
