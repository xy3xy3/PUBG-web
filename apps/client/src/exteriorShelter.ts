import * as T from 'three'
import {exteriorShelter,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Shelter=ReturnType<typeof exteriorShelter>
type Point={x:number,z:number}
type Vertex=[number,number,number]

const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const ease=(n:number)=>n*n*(3-2*n)
function distance(x:number,z:number,a:Point,b:Point){
  const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))
  return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)
}

export function shelterSite(shelter=exteriorShelter()){
  const hut=shelter.buildings[0],r=hut.roof,top=r.y+r.h*.5
  const bands=12
  const roofShadow=Array.from({length:bands},(_,i)=>{
    const t=(i+.5)/bands,h=hut.pitch.rise*t
    return {x:r.x+r.w*(t-.5),z:r.z,y:top+h*.5,w:r.w/bands,h,d:r.d}
  })
  const segments=shelter.trail.slice(1).map((x,i)=>[shelter.trail[i],x] as const)
  const trailArea=segments.map(([a,b])=>({x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,w:Math.abs(a.x-b.x)+2.72,d:Math.abs(a.z-b.z)+2.72}))
  // Keep the terrain's sole shadow/material slot focused on the original
  // grass track and hut; the two inert vista rocks add no terrain objects.
  const site=surveySite([{model:hut,finish:'timber'}],[...shelter.paving,...trailArea],shelter.clearings,false,roofShadow)
  const {sunHeight,sunOrigin,sunStep,courtyard}=site.uniforms
  const {x:ox,z:oz}=sunOrigin.value,step=sunStep.value,{data,width:n}=sunHeight.value.image
  // Cull the one draw as a group while retaining the actual hut as the
  // origin of siding/stone coordinates and all collision from shared data.
  const {x,z,w,d}=shelter.bounds
  const bounds={x,z,w,d}
  courtyard.value.set(hut.bounds.x,hut.bounds.z,hut.bounds.w*.5,hut.bounds.d*.5)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.37*Math.sin(z*.35+x*.19)+.12*Math.sin(z*.89-x*.31)
    const v=z+.34*Math.sin(x*.32-z*.22)+.14*Math.sin(x*.71+z*.78)
    let coat=0
    for(const q of shelter.paving){
      const dx=Math.abs(u-q.x)-q.w*.5,dz=Math.abs(v-q.z)-q.d*.5
      const t=clamp((.96-Math.max(dx,dz))/1.99)
      coat=Math.max(coat,166*ease(t))
    }
    for(const [a,b] of segments){
      const t=clamp((1.46-distance(u,v,a,b))/1.35)
      const grain=.81+.19*Math.sin(u*.63+v*.59+.4*Math.sin(u*.19))
      coat=Math.max(coat,156*grain*ease(t))
    }
    data[2*(j*n+i)+1]=Math.round(coat)
  }
  return {...site,bounds}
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
      float seam(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.40,w+.45*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.095,.53,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 panel=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
        vec2 uv=n.y>.53?at:panel;
        float rock=texture2D(stone,uv*.339).r;
        float dust=texture2D(grit,uv*.437).g;
        float moss=texture2D(stone,uv*.092+vec2(.17,.52)).g;
        vec3 paint=tint*clamp(.61+1.63*rock+1.24*dust,.55,1.36);
        if(finish<.5){
          float wood=texture2D(grit,vec2(panel.x*.107,panel.y*2.11)).r;
          float strip=panel.y*5.68;
          float tone=fract(sin(floor(strip)*17.83)*2461.6);
          paint*=.72+1.19*wood+.16*tone;
          paint*=1.-.46*seam(strip,.048)-.20*seam(panel.x*.47+floor(strip)*.41,.024);
        }else if(finish<1.5){
          float bedding=panel.y*2.63+.08*sin(panel.x*2.3);
          float stagger=panel.x*1.80+.53*mod(floor(bedding),2.)+.13*sin(panel.x*1.73+height);
          float line=max(seam(bedding,.045),seam(stagger,.039));
          paint=mix(paint,paint*vec3(.55,.61,.52),.57*(1.-smoothstep(.18,.85,height+.91*moss)));
          if(abs(n.y)<.45)paint*=1.-.41*line;
        }else if(finish<2.5){
          vec2 p=at.yx;
          float ridge=p.x*6.18;
          float panelTone=fract(sin(floor(p.x*.65)*1.73)*416.58);
          float fold=(.5+.5*cos(ridge*6.283185))*(1.-smoothstep(.09,.55,fwidth(ridge)));
          if(n.y>.61)paint*=.77+.31*fold+.14*panelTone-.26*seam(p.x*.65,.02)-.15*seam(p.y*.84,.016);
          else paint*=.70+.23*panelTone;
          if(n.y<-.45)paint*=.70;
        }else if(finish<3.5){
          // Mineral variation is continuous across the exact shared crest
          // and geometric facets. Contrast does not imply a bevel or step.
          vec2 p=mat2(.864,.504,-.504,.864)*at;
          float marks=sin(2.38*p.x+.97*sin(p.y*1.29))*.56+sin(p.y*3.73+.72*p.x)*.32;
          float weather=smoothstep(-.28,.71,marks+rock*1.59+dust*.53-.29);
          float layers=height*5.29+p.x*.48+p.y*.18+.49*sin(p.x*2.21)+moss*2.38;
          float fractures=seam(layers,.044)*smoothstep(.076,.214,rock+.39*dust);
          float silt=(1.-smoothstep(.13,.73,height))*(.60+.40*weather);
          vec3 shale=mix(tint*vec3(.62,.75,.71),tint*vec3(1.28,1.19,1.02),weather);
          paint=shale*(.73+1.23*rock+.76*dust)*(1.-.23*fractures);
          paint=mix(paint,paint*vec3(.76,.83,.60),silt*.68);
          paint*=mix(.76,.94,smoothstep(.06,.82,abs(n.y)));
        }else{
          float fibre=texture2D(grit,panel*vec2(2.18,.145)).r;
          paint*=.73+1.39*fibre;
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.26,.278,.286),vec3(.648,.655,.627),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.50*shade)+sun*vec3(1.171,1.103,.966)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

function faces(points:readonly Vertex[],order:readonly number[]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(order.flatMap(i=>points[i]),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(order.flatMap(i=>[points[i][0],points[i][2]]),2))
  g.computeVertexNormals()
  return g
}

const skinOrder=[0,1,2,0,2,3,4,7,6,4,6,5,0,4,5,0,5,1,3,2,6,3,6,7,1,5,6,1,6,2,0,3,7,0,7,4]
function risingRoof(r:CampHallBox,rise:number){
  const w=r.w*.5,d=r.d*.5,h=r.h*.5
  // Visible +X high edge is exactly the authoritative roof-height plane.
  return faces([[-w,-h,-d],[w,-h,-d],[w,-h,d],[-w,-h,d],[-w,h,-d],[w,h+rise,-d],[w,h+rise,d],[-w,h,d]],skinOrder)
}

function ridgeRock({shell:s,shape,seed}:Shelter['rocks'][number]){
  const w=s.w*.5,h=s.h*.5,d=s.d*.5
  const cut=shape==='ledge'?.15:.22
  const lean=.08*Math.sin(seed)
  const p:Vertex[]=[[-w*.83,-h,-d*.73],[w*.63,-h,-d*.79],[w*.79,-h,d*.78],[-w*.74,-h,d*.68],
    [-w,h,-d],[w,h,-d],[w,h,d],[-w,h,d],
    [-w*(.84+lean),h*(.21+cut),-d*(.82+lean)],[w*.88,h*(.35-cut),-d*(.98-lean)],
    [w*(.70-cut),h*(.28+lean),d*.86],[-w*.94,h*(.38+lean),d*(.79+cut*.65)]]
  return faces(p,[
    0,1,2,0,2,3,4,7,6,4,6,5,
    0,8,9,0,9,1,8,4,5,8,5,9,3,2,10,3,10,11,11,10,6,11,6,7,
    1,9,10,1,10,2,9,5,6,9,6,10,0,3,11,0,11,8,8,11,7,8,7,4,
  ])
}

export function shelterGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const shelter=exteriorShelter(),hut=shelter.buildings[0],{model,steps}=site.sections[0]
  const batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let count=0,level=hut.base
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=1){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  function part(g:T.BufferGeometry,b:Box,coat:number,mode:number){
    batch.part(g,coat,b.x,b.y,b.z);mark(mode,g.attributes.position.count);g.dispose()
  }
  const lower=hut.base+.94
  for(const q of model.walls){
    if(q.kind==='column'){
      box(q,0x62594b,4);continue
    }
    if(q.kind==='partition'||q.kind==='sill'&&Math.min(q.w,q.d)>.5){
      box(q,q.kind==='partition'?0x94918a:0x7e6e5c,q.kind==='partition'?1:0);continue
    }
    const lo=q.y-q.h*.5,hi=q.y+q.h*.5,cut=Math.max(lo,Math.min(hi,lower))
    if(cut>lo+.001)box({...q,h:cut-lo,y:(lo+cut)*.5},0xa09a89,1)
    if(hi>cut+.001)box({...q,h:hi-cut,y:(hi+cut)*.5},0x888272,0)
  }
  for(const f of model.floors){
    if(f===hut.roof){part(risingRoof(f,hut.pitch.rise),f,0x686d67,2);continue}
    if(f.kind==='roof')box(f,0x73766b,2)
    else if(f.kind==='floor')box(f,0xa29c8a)
    else box(f,0x959183)
  }
  for(const t of steps)box(t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.075,h:t.h+.15}:t,0x9c9788)
  for(const r of shelter.rocks){
    level=r.shell.y-r.shell.h*.5
    part(ridgeRock(r),r.shell,r.shape==='ledge'?0x677064:0x736d5d,3)
  }
  const shell=count
  level=hut.base
  for(const q of model.walls){
    if(q.kind!=='lintel')continue
    const outside=Math.abs(q.x-hut.bounds.x)>hut.bounds.w*.5-.25||Math.abs(q.z-hut.bounds.z)>hut.bounds.d*.5-.25
    if(!outside)continue
    const across=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h*.5
    const sill=model.walls.find(v=>v.kind==='sill'&&Math.abs(v.x-q.x)<.01&&Math.abs(v.z-q.z)<.01&&Math.abs(v.y-v.h*.5-level)<.013)
    const foot=level+(sill?.h??0),h=head-foot
    if(h<.38||h>2.74)continue
    const trim=(u:number,y:number,a:number,h:number,c:number,color=0x62594b)=>
      box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?a:c,d:across?c:a,y,h},color,4)
    trim(0,head+.048,w+.163,.095,d+.079)
    if(sill)trim(0,foot-.052,w+.213,.103,d+.158,0x776f60)
    trim(-(w+.081)*.5,(head+foot)*.5,.080,h,d+.079)
    trim((w+.081)*.5,(head+foot)*.5,.080,h,d+.079)
  }
  const mesh=batch.mesh(ridgeMaterial(site,light,stone,grit))
  mesh.castShadow=mesh.receiveShadow=false
  mesh.geometry.setAttribute('surface',new T.Float32BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  return {mesh,shell}
}
