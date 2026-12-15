import * as T from 'three'
import {exteriorLakawi,type CampHallBox,type CampHallStair} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Shore=ReturnType<typeof exteriorLakawi>

function roofShade({roof:r,pitch}:Shore['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,n=9
  return Array.from({length:n},(_,i)=>{
    const t=(i+.5)/n
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/n}
  })
}

export function lakawiSite(shore=exteriorLakawi()){
  const parts=[...shore.buildings,shore.boardwalk].map(b=>
    ({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'timber' as const}))
  const site=surveySite(parts,[...shore.paving,...(shore.plots)],shore.clearings,true,shore.buildings.flatMap(roofShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.42*Math.sin(.31*z+.205*x)+.13*Math.sin(z*.91-x*.42)
    const v=z+.39*Math.sin(.34*x-.167*z)+.18*Math.sin(x*.71+z*.89)
    let coat=0
    for(const q of shore.paving){
      const dx=Math.abs(u-q.x)-q.w*.5,dz=Math.abs(v-q.z)-q.d*.5,edge=Math.max(dx,dz)
      const t=Math.max(0,Math.min(1,(1.52-edge)/2.17))
      coat=Math.max(coat,123*t*t*(3-2*t))
    }
    for(const q of shore.plots){
      // Dry weathered beds, never new water. Wide mineral centers and
      // a low contrasting band at the edge read from the actual slope.
      const ux=u-q.x,vz=v-q.z,hx=q.w*.5,hz=q.d*.5
      const rim=Math.max(Math.abs(ux)-hx,Math.abs(vz)-hz)
      const spread=Math.max(0,Math.min(1,(.82-rim)/1.32))
      const band=.50+.50*Math.sin((q.w>q.d?vz:ux)*1.37+.32*Math.sin((ux+vz)*.74))
      const grit=.50+.50*Math.cos(.37*ux-.77*vz+1.31*Math.sin(vz*.21))
      const crust=(172+26*band+22*grit)*spread*spread*(3-2*spread)
      coat=Math.max(coat,crust)
    }
    data[2*(j*n+i)+1]=Math.round(coat)
  }
  return site
}

function saltMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
      float join(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.35,w+.34*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.095,.59,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 vertical=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
        vec2 uv=abs(n.y)>.63?at:vertical;
        float grain=texture2D(stone,uv*.344).r;
        float chips=texture2D(grit,uv*.422).g;
        float grime=texture2D(stone,uv*vec2(.31,.081)).g;
        float vapour=texture2D(stone,uv*.113+vec2(.26,.62)).r;
        vec3 paint=tint*clamp(.59+1.83*grain+1.26*chips,.52,1.34);
        if(finish<.5){
          vec2 board=vertical*vec2(.31,4.97);
          board.x+=.53*mod(floor(board.y),2.);
          float shade=fract(sin(floor(board.y)*1.818+floor(board.x)*7.59)*39.56);
          float fibre=texture2D(grit,vec2(vertical.x*.11,vertical.y*2.33)).r;
          paint*=.68+1.39*fibre+.22*shade;
          paint*=1.-.47*join(board.y,.058)-.25*join(board.x,.021);
          paint=mix(paint,paint*vec3(.54,.66,.55),.42*smoothstep(.087,.241,vapour+.39*grime));
        }else if(finish<1.5){
          float moss=1.-smoothstep(.033,.84,height+.62*vapour+.54*grime);
          paint=mix(paint,paint*vec3(.50,.61,.53),.63*moss);
          paint*=.87+.21*smoothstep(.07,.24,grain+.51*chips);
          paint*=1.-.15*max(join(uv.x*.56,.018),join(uv.y*.74,.019));
        }else if(finish<2.5){
          vec2 p=abs(n.x)>.03?at.yx:at;
          float rib=p.x*5.22,fold=.5+.5*cos(rib*6.283185);
          float plate=fract(sin(floor(p.x*.66)*.91+floor(p.y*.57)*7.3)*46.9);
          paint*=.78+.33*smoothstep(.14,.83,fold)*(1.-smoothstep(.103,.56,fwidth(rib)))+.14*plate;
          paint*=1.-.22*join(p.x*.66,.024)-.18*join(p.y*.57,.028);
          paint=mix(paint,vec3(.191,.127,.095),.42*smoothstep(.108,.244,grime+.43*chips+.28*vapour));
          if(n.y<-.60)paint*=.55;
        }else if(finish<4.5){
          // Plank grooves follow the actual traversable sloping deck;
          // they are not disconnected strips or an extra height field.
          vec2 p=finish<3.5?at:at.yx;
          float pitch=p.y*4.33;
          float tone=fract(sin(floor(pitch)*1.424)*44.8);
          float fibre=texture2D(grit,vec2(p.x*.092,p.y*1.76)).r;
          paint*=.72+1.22*fibre+.12*tone;
          if(n.y>.46)paint*=1.-.45*join(pitch,.067);
          if(n.y<-.49)paint*=.64;
        }else{
          float fibre=texture2D(stone,vertical*vec2(2.47,.082)).r;
          paint*=.72+1.31*fibre;
          paint=mix(paint,paint*vec3(.48,.59,.49),.37*smoothstep(.095,.244,vapour+.39*grime));
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.25,.28,.279),vec3(.659,.658,.616),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.48*shade)+sun*vec3(1.188,1.08,.917)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

/** An unbroken flat slab whose *upper* plane follows the same continuous
 * ramp as the nav surface, including both ends in either direction. */
function deckRamp(batch:Batch,g:CampHallStair,thick=.16){
  const along=g.up.endsWith('x'),direction=g.up.startsWith('-')?-1:1
  const run=along?g.w:g.d,rise=g.high-g.low,span=Math.hypot(run,rise),angle=Math.atan2(direction*rise,run)
  const x=g.x+(along?Math.sin(angle)*thick*.5:0)
  const z=g.z+(along?0:Math.sin(angle)*thick*.5)
  const y=(g.low+g.high)*.5-Math.cos(angle)*thick*.5
  batch.box(0x93816a,x,y,z,along?span:g.w,thick,along?g.d:span,along?0:-angle,0,along?angle:0)
  return along?4:3
}

export function lakawiGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const shore=exteriorLakawi(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=1){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of shore.buildings.entries()){
    const {model,steps}=site.sections[i],lumber=b.finish==='salt-timber',r=b.roof
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,lumber?0x736a5a:0x73786f,f===r?5:2)
        if(f===r&&b.pitch){
          const hip=hippedRoof(f,b.pitch,b.pitch.a>0)
          batch.part(hip,lumber?0x85827a:0x748182,f.x,f.y+f.h*.5,f.z)
          mark(2,hip.attributes.position.count)
          hip.dispose()
        }
      }else if(f.kind==='floor'&&lumber)box(f,0x978069,3)
      else box(f,0xa09a84)
    }
    for(const q of model.walls){
      if(q.kind==='rail')box(q,0x655c49,5)
      else if(q.kind==='column')box(q,lumber?0x736450:0x94978a,lumber?5:1)
      else if(q.kind==='partition')box(q,lumber?0x988c75:0xaeaa95,lumber?0:1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.51)box(q,0x8d806a,lumber?3:1)
      else box(q,lumber?0x868176:0xb3b5a2,lumber?0:1)
    }
    for(const t of steps)box(t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.081,h:t.h+.162}:t,0xa6a08c)
  }
  const deck=shore.boardwalk,{model}=site.sections[shore.buildings.length]
  level=deck.grade.low
  for(const f of model.floors)box(f,0x9d876b,3)
  for(const w of model.walls)box(w,w.kind==='rail'?0x665946:0x82715a,5)
  mark(deckRamp(batch,deck.grade),cube.index!.count)
  const shell=count
  for(const [i,b] of shore.buildings.entries()){
    const {model}=site.sections[i],lumber=b.finish==='salt-timber',r=b.roof
    level=b.base
    const trim=lumber?0x5c5a51:0x657168
    box({...r,w:r.w+.093,d:r.d+.093,h:.119,y:r.y-.041},trim,5)
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.20)continue
      const ext=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.34||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.34
      if(!ext)continue
      const across=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h*.5
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h*.5-level)<.011)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.35||h>3.8)continue
      const rim=(u:number,y:number,a:number,h:number,c:number,tint=trim)=>
        box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?a:c,d:across?c:a,y,h},tint,5)
      rim(0,head+.049,w+.179,.098,d+.083)
      if(sill)rim(0,foot-.055,w+.247,.110,d+.177,lumber?0x857c69:0x9d9f8c)
      for(const k of [-1,1])rim(k*(w*.5+.046),(foot+head)*.5,.086,h,d+.089)
    }
  }
  const mesh=batch.mesh(saltMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
