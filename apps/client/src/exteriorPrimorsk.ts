import * as T from 'three'
import {exteriorPrimorsk,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Coast=ReturnType<typeof exteriorPrimorsk>

function capShade({roof:r,pitch}:Coast['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=10
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/count}
  })
}

export function primorskSite(town=exteriorPrimorsk()){
  const parts=town.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const yard={walls:[...town.edging],floors:[],stairs:[],entry:town.entry}
  const site=surveySite([...parts,{model:yard,finish:'plaster'}],town.paving,town.clearings,true,town.buildings.flatMap(capShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms,{data,width:n}=sunHeight.value.image
  const {x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // A worn domestic path, not a new street. Reuse the land chart's
  // existing color channel and blend the gravel into the grass.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.68*Math.sin(.28*z+.178*x)+.22*Math.sin(z*.67-x*.52)
    const v=z+.66*Math.sin(.32*x-.219*z)+.26*Math.sin(x*.78+z*.66)
    let rim=Infinity
    for(const b of town.paving){
      const a=Math.abs(u-b.x)-b.w*.5,c=Math.abs(v-b.z)-b.d*.5
      if(a>3.3||c>3.3)continue
      rim=Math.min(rim,Math.hypot(Math.max(a,0),Math.max(c,0))+Math.min(0,Math.max(a,c)))
    }
    const t=Math.max(0,Math.min(1,(2.25-rim)/3.28))
    data[2*(j*n+i)+1]=Math.round(236*t*t*(3-2*t))
  }
  return site
}

function coastMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
      float groove(float q,float w){
        float px=fwidth(q);
        return (1.-smoothstep(w*.38,w+.31*px,abs(fract(q+.5)-.5)))*(1.-smoothstep(.095,.61,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 vertical=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
        vec2 uv=abs(n.y)>.67?at:vertical;
        float grain=texture2D(stone,uv*.352).r;
        float dust=texture2D(grit,uv*.401).g;
        float drip=texture2D(stone,uv*vec2(.42,.081)).g;
        float weathered=texture2D(stone,uv*.081+vec2(.315,.627)).r;
        vec3 paint=tint*clamp(.63+1.74*grain+1.28*dust,.55,1.32);
        if(finish<.5){
          // Small chips and salt lines vary in height along the unpainted
          // foundation, including the narrow terracotta-colored course.
          float damp=1.-smoothstep(.02,.77,height+2.15*drip+.31*weathered);
          paint=mix(paint,paint*vec3(.59,.64,.52),.67*damp);
          float repair=smoothstep(.14,.26,weathered+.29*drip);
          paint=mix(paint,vec3(.31,.28,.221),repair*.31);
          float chalk=smoothstep(.15,.26,grain+.58*dust);
          paint*=.90+.22*chalk;
          if(n.y<-.69)paint*=.76;
        }else if(finish<1.5){
          vec2 axis=abs(n.x)>.02?at.yx:at;
          vec2 tile=axis*vec2(2.86,4.53);
          tile.x+=.47*mod(floor(tile.y),2.);
          float fine=1.-smoothstep(.09,.59,fwidth(tile.y));
          paint*=1.-.28*groove(tile.x,.051)-.31*groove(tile.y,.071);
          paint*=.84+.17*smoothstep(.06,.43,fract(tile.y))*fine;
          paint=mix(paint,paint*vec3(.56,.72,.57),.37*smoothstep(.075,.22,weathered+.36*dust));
          if(n.y<-.65)paint*=.57;
        }else if(finish<2.5){
          vec2 axis=abs(n.x)>.02?at.yx:at;
          float rib=axis.x*4.55,curve=.5+.5*cos(rib*6.283185);
          paint*=.83+.30*smoothstep(.15,.87,curve)*(1.-smoothstep(.095,.53,fwidth(rib)));
          paint*=1.-.28*groove(axis.x*.71,.027)-.18*groove(axis.y*.53,.023);
          paint=mix(paint,vec3(.195,.110,.067),.39*smoothstep(.104,.237,drip+.54*grain));
          if(n.y<-.66)paint*=.51;
        }else if(finish<3.5){
          // Masonry at the garden margin: pale mortar and irregular darker
          // stones rather than shipping-yard concrete or a featureless wall.
          vec2 stoneUv=uv*vec2(2.53,4.29);
          stoneUv.x+=.48*mod(floor(stoneUv.y),2.)+(weathered-.19)*1.8;
          float masonry=max(groove(stoneUv.x,.062),groove(stoneUv.y,.073));
          paint=mix(paint,vec3(.287,.268,.22),masonry*.70);
          paint=mix(paint,paint*vec3(.57,.71,.60),.53*(1.-smoothstep(.042,.50,height+drip)));
        }else{
          float rust=smoothstep(.084,.212,drip+.44*grain);
          paint=mix(paint,vec3(.187,.110,.066),.42*rust);
        }
        float shadow=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.241,.265,.277),vec3(.642,.652,.605),.5+.5*n.y);
        vec3 day=paint*(ambient*(1.-.49*shadow)+sun*vec3(1.21,1.10,.932)*(1.-shadow));
        gl_FragColor=vec4(mix(fogTint,day,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function primorskGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const town=exteriorPrimorsk(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,length:number){
    count+=length
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,home] of town.buildings.entries()){
    const {model,steps}=site.sections[i],r=home.roof,house=home.finish==='coastal-plaster'
    const lime=0xcbc6b2,ochre=0xb18e67,grey=0x97a198,base=0x8c836f
    level=home.base
    for(const q of model.floors){
      if(q.kind==='roof'){
        box(q,house?0x725b4d:0x737e7c,q===r?4:2)
        if(q===r&&home.pitch){
          const pitched=hippedRoof(q,home.pitch)
          batch.part(pitched,house?0x916750:0x747e81,q.x,q.y+q.h*.5,q.z)
          mark(house?1:2,pitched.attributes.position.count)
          pitched.dispose()
        }
      }else box(q,q.kind==='floor'?0xaaa396:base,q.kind==='foundation'?3:0)
    }
    for(const q of model.walls){
      const upper=home.upper!==undefined&&q.y-q.h*.5>=home.upper-.12
      const lv=upper?home.upper!:home.base
      level=lv
      const exterior=Math.abs(q.x-home.bounds.x)>home.bounds.w*.5-.35||Math.abs(q.z-home.bounds.z)>home.bounds.d*.5-.35
      if(q.kind==='rail')box(q,0x586362,4)
      else if(q.kind==='column')box(q,house?0x8e8876:0xa3a598,0)
      else if(q.kind==='partition'||!exterior)box(q,house?0xa5a098:0x8f9284)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.53)box(q,0x8b8173,3)
      else box(q,house?(upper?lime:ochre):grey)
    }
    level=home.base
    for(const t of steps){
      const bottom=t.y+t.h*.5<=level+1e-5
      box(bottom?{...t,y:t.y-.105,h:t.h+.21}:t,0xa49b8b,bottom?3:0)
    }
  }
  for(const b of town.edging){
    level=b.y-b.h*.5
    box(b,0x978b77,3)
  }
  const shell=count
  for(const [i,home] of town.buildings.entries()){
    const {model}=site.sections[i],r=home.roof,house=home.finish==='coastal-plaster'
    const trim=house?0x646761:0x536563
    level=home.base
    box({...r,w:r.w+.097,d:r.d+.097,h:.129,y:r.y-.041},house?0x6f5749:0x505c5c,4)
    if(house&&home.upper!==undefined){
      const {x,z,w,d}=home.bounds,y=home.upper-.105
      // The light plaster string course never spans any opening above
      // the upper floor. The lateral porch overlaps its slab face only.
      for(const edge of [-1,1]){
        box({x,z:z+edge*(d*.5+.029),y,w,h:.145,d:.065},0xbaac94)
        box({x:x+edge*(w*.5+.029),z,y,w:.065,h:.145,d:d-.075},0xbaac94)
      }
    }
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.21)continue
      const exterior=Math.abs(q.x-home.bounds.x)>home.bounds.w*.5-.34||Math.abs(q.z-home.bounds.z)>home.bounds.d*.5-.34
      if(!exterior)continue
      const along=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h*.5
      level=home.upper!==undefined&&head>home.upper+.47?home.upper:home.base
      const sill=model.walls.find(s=>s.kind==='sill'&&s.x===q.x&&s.z===q.z&&Math.abs(s.y-s.h*.5-level)<.016)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.34||h>3.95)continue
      const rim=(u:number,y:number,a:number,h:number,dep:number,coat=trim)=>
        box({x:q.x+(along?u:0),z:q.z+(along?0:u),w:along?a:dep,d:along?dep:a,y,h},coat,4)
      rim(0,head+.052,w+.185,.104,d+.094)
      if(sill)rim(0,foot-.062,w+.25,.124,d+.176,house?0xb8b0a0:0x8a9083)
      for(const sign of [-1,1])rim(sign*(w*.5+.042),(foot+head)*.5,.083,h,d+.091)
    }
  }
  const mesh=batch.mesh(coastMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
