import * as T from 'three'
import {exteriorTatMok,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Village=ReturnType<typeof exteriorTatMok>

function slopeShade({roof:r,pitch}:Village['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=9
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/count}
  })
}

export function tatMokSite(village=exteriorTatMok()){
  const parts=village.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'timber' as const}))
  const site=surveySite(parts,village.paving,village.clearings,true,
    [...village.buildings.flatMap(slopeShade),...village.stacks.map(x=>x.shell)],0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // Chart paint softens the yards into individual red-earth margins.
  // It cannot create a slab, grade the terrain or reroute the old road.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.63*Math.sin(.29*z+.24*x)+.23*Math.sin(z*.81-x*.48)
    const v=z+.62*Math.sin(.37*x-.16*z)+.22*Math.sin(x*.76+z*.92)
    let rim=Infinity
    for(const q of village.paving){
      const a=Math.abs(u-q.x)-q.w*.5,b=Math.abs(v-q.z)-q.d*.5
      if(a>3.1||b>3.1)continue
      rim=Math.min(rim,Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(0,Math.max(a,b)))
    }
    const t=Math.max(0,Math.min(1,(2.2-rim)/3.07))
    data[2*(j*n+i)+1]=Math.round(207*t*t*(3-2*t))
  }
  return site
}

function marketMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
        return (1.-smoothstep(w*.35,w+.36*px,abs(fract(q+.5)-.5)))*(1.-smoothstep(.095,.59,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float elev=world.y-level;
        vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,elev);
        vec2 uv=abs(n.y)>.65?at:side;
        float coarse=texture2D(stone,uv*.31).r;
        float speck=texture2D(grit,uv*.46).g;
        float drip=texture2D(stone,uv*vec2(.32,.068)).g;
        float damp=texture2D(stone,uv*.112+vec2(.26,.53)).r;
        vec3 paint=tint*clamp(.57+1.93*coarse+1.37*speck,.53,1.37);
        if(finish<.5){
          // Weather does not stain every board the same shade. Lateral
          // seams keep the street face irregular without extra draw groups.
          vec2 joinery=side*vec2(.37,5.29);
          joinery.x+=.53*mod(floor(joinery.y),2.);
          float tone=fract(sin(floor(joinery.y)*1.59+floor(joinery.x)*9.17)*44.38);
          float fibre=texture2D(grit,vec2(side.x*.10,side.y*2.35)).r;
          paint*=.66+1.39*fibre+.17*tone;
          paint*=1.-.44*seam(joinery.y,.061)-.24*seam(joinery.x,.026);
          paint=mix(paint,paint*vec3(.57,.65,.53),.50*smoothstep(.116,.224,drip+.45*damp));
        }else if(finish<1.5){
          float humid=1.-smoothstep(.016,.91,elev+.71*damp+.53*drip);
          paint=mix(paint,paint*vec3(.48,.55,.45),humid*.64);
          float chalk=smoothstep(.108,.273,coarse+.49*speck);
          paint*=.87+.25*chalk;
          paint*=1.-.13*max(seam(uv.x*.64,.012),seam(uv.y*.91,.019));
        }else if(finish<3.5){
          vec2 p=abs(n.x)>.03?at.yx:at;
          float rib=p.x*5.05,fold=.5+.5*cos(rib*6.283185);
          float a=1.-smoothstep(.096,.54,fwidth(rib));
          float panel=fract(sin(floor(p.x*.78)*1.693+floor(p.y*.59)*7.14)*41.14);
          float edge=max(seam(p.x*.78,.024),seam(p.y*.59,.024));
          paint*=.76+.33*a*smoothstep(.16,.83,fold)+.16*panel-.22*edge;
          float oxide=smoothstep(.086,.248,drip+.37*speck+.37*damp+.063*panel);
          vec3 bare=finish<2.5?vec3(.216,.105,.078):vec3(.188,.134,.098);
          paint=mix(paint,bare,oxide*(finish<2.5?.54:.42));
          if(n.y<-.62)paint*=.52;
        }else if(finish<4.5){
          float fibre=texture2D(stone,side*vec2(2.05,.093)).r;
          paint*=.72+1.23*fibre;
          paint=mix(paint,paint*vec3(.48,.57,.45),.45*smoothstep(.104,.237,damp+.35*drip));
        }else{
          vec2 plank=at*vec2(.48,4.65);
          plank.x+=.53*mod(floor(plank.y),2.);
          paint*=1.-.38*max(seam(plank.x,.041),seam(plank.y,.057));
          if(n.y<-.65)paint*=.59;
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.256,.281,.284),vec3(.646,.655,.601),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.50*shade)+sun*vec3(1.196,1.087,.910)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function tatMokGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const village=exteriorTatMok(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=1){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of village.buildings.entries()){
    const {model,steps}=site.sections[i],timber=b.finish==='weathered-larch',r=b.roof
    const wall=timber?0x918067:0x859187,roof=timber?0x797b75:0x786f62,base=0x918472
    level=b.base
    for(const q of model.floors){
      if(q.kind==='roof'){
        box(q,q===r?(timber?0x756956:0x777d77):0x67716d,q===r?4:3)
        if(q===r&&b.pitch){
          const {h,a,c}=b.pitch
          // The small shed has a north-south ridge despite its wider eaves.
          const hip=(c>a)===(q.d>q.w)?hippedRoof(q,b.pitch):
            (()=>{
              const w=q.w*.5,d=q.d*.5
              const n=[-w,0,-d],e=[w,0,-d],s=[w,0,d],l=[-w,0,d],p=[0,h,-c],v=[0,h,c]
              const faces=[n,p,e,e,p,v,e,v,s,s,v,l,l,v,p,l,p,n]
              const mesh=new T.BufferGeometry()
              mesh.setAttribute('position',new T.Float32BufferAttribute(faces.flat(),3))
              mesh.setAttribute('uv',new T.Float32BufferAttribute(faces.flatMap(row=>[0,h-row[1]]),2))
              mesh.computeVertexNormals()
              return mesh
            })()
          batch.part(hip,roof,q.x,q.y+q.h*.5,q.z)
          mark(timber?2:3,hip.attributes.position.count)
          hip.dispose()
        }
      }else if(q.kind==='floor'&&timber)box(q,0x96816a,5)
      else box(q,base)
    }
    for(const q of model.walls){
      const tall=q.y-q.h*.5>=r.y+r.h*.5-.10
      if(tall)box(q,0x8e8273)
      else if(q.kind==='rail')box(q,timber?0x655a49:0x657067,4)
      else if(q.kind==='column')box(q,timber?0x716351:0xa2a292,timber?4:1)
      else if(q.kind==='partition')box(q,timber?0xa0947e:0xa6a18e,timber?0:1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.53)box(q,0x8e7e67,timber?5:1)
      else box(q,wall,timber?0:1)
    }
    for(const t of steps){
      const y=t.y+t.h*.5
      box(y<=level+1e-5?{...t,y:t.y-.093,h:t.h+.186}:t,timber?0x9c8c71:0xa49c86)
    }
  }
  for(const {shell:timber} of village.stacks){
    level=timber.y-timber.h*.5
    box(timber,0x8d6b4b,5)
  }
  const shell=count
  for(const [i,b] of village.buildings.entries()){
    const {model}=site.sections[i],r=b.roof,timber=b.finish==='weathered-larch'
    const trim=timber?0x5c5142:0x687064
    level=b.base
    box({...r,w:r.w+.092,d:r.d+.092,h:.12,y:r.y-.04},timber?0x70523f:0x5a6561,4)
    for(const q of model.walls){
      if(q.kind==='column'&&timber){
        box({...q,h:.121,y:q.y+q.h*.5-.069,w:q.w+.071,d:q.d+.071},0x655544,4)
        continue
      }
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.20)continue
      const ext=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.36||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.36
      if(!ext)continue
      const along=q.w>q.d,span=Math.max(q.w,q.d),depth=Math.min(q.w,q.d),head=q.y-q.h*.5
      level=b.base
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h*.5-level)<.012)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.35||h>3.95)continue
      const rim=(u:number,y:number,w:number,h:number,d:number,color=trim)=>
        box({x:q.x+(along?u:0),z:q.z+(along?0:u),w:along?w:d,d:along?d:w,y,h},color,4)
      rim(0,head+.048,span+.188,.096,depth+.098)
      if(sill)rim(0,foot-.057,span+.241,.114,depth+.179,timber?0x847768:0x989786)
      for(const side of [-1,1])rim(side*(span*.5+.047),(head+foot)*.5,.091,h,depth+.081)
    }
  }
  const mesh=batch.mesh(marketMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
