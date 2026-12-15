import * as T from 'three'
import {exteriorSchool,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

// The guards have a solid collision envelope, but light from the open
// court can pass between their uprights. Never cap the two stair wells.
function guard(b:CampHallBox):CampHallBox[]{
  if(b.kind!=='rail')return [b]
  const along=b.w>b.d,span=Math.max(b.w,b.d),n=Math.ceil(span/1.17)
  const out=[{...b,y:b.y+b.h/2-.052,h:.104},{...b,y:b.y-.01,h:.041}]
  for(let i=0;i<=n;i++){
    const t=(i/n-.5)*(span-.092)
    out.push({...b,x:b.x+(along?t:0),z:b.z+(along?0:t),w:.092,d:.092})
  }
  return out
}

export function schoolSite(school=exteriorSchool()){
  const model={...school,walls:school.walls.flatMap(guard)}
  return surveySite([{model,finish:'plaster'}],school.paving,school.clearings)
}

function schoolMaterial(site:HallSite,light:Sun,stone:T.Texture,grit:T.Texture){
  const {gym,centre}=exteriorSchool()
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},
      origin:{value:new T.Vector3(centre.x,site.grade,centre.z)},rise:{value:site.rise},
      hall:{value:new T.Vector3(gym.x,gym.level,gym.z)},
      density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface;
      varying float finish;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish;
      varying vec3 world,face,tint;
      uniform sampler2D stone,grit;
      uniform float density,rise;
      uniform vec3 fogTint,origin,hall;
      float seam(vec2 p){
        vec2 d=abs(fract(.5+p)-.5);
        return (1.-smoothstep(.007,.036,min(d.x,d.y)))*(1.-smoothstep(.066,.53,length(fwidth(p))));
      }
      float line(float d,float aa){
        return (1.-smoothstep(.036-aa,.036+aa,abs(d)))*min(1.,.064/aa);
      }
      vec3 court(vec2 at){
        vec2 planks=at*vec2(.42,6.2);
        planks.x+=.33*floor(planks.y);
        float seed=fract(sin(dot(floor(planks),vec2(28.1,39.5)))*45.91);
        float grain=texture2D(grit,at*vec2(.1,1.22)).g;
        vec3 wood=vec3(.49,.259,.111)*(.61+grain*1.02+.18*seed-.23*seam(planks));
        vec2 p=abs(at);
        float aa=clamp(length(fwidth(at))*.52,.004,.25);
        float side=max(p.x-9.6,p.y-6.25),key=max(5.92-p.x,p.y-1.86);
        float lines=max(line(side,aa),line(p.x,aa));
        lines=max(lines,line(length(p)-1.65,aa));
        lines=max(lines,line(key,aa));
        lines=max(lines,line(length(vec2(5.92-p.x,p.y))-1.52,aa));
        vec3 paint=side<.0?(key<.0?wood*vec3(.54,.77,.77):wood):vec3(.06,.185,.14);
        return mix(paint,vec3(.9,.84,.67),side<aa+.04?lines:0.);
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world,local=world-origin;
        vec2 uv=abs(n.y)>.5?local.xz:vec2(local.x+local.z,local.y);
        float gritValue=texture2D(grit,uv*.49).g;
        float rock=texture2D(stone,uv*.173).g;
        float wear=clamp(.55+gritValue*.89+rock*2.87,.58,1.28);
        vec3 paint=tint;
        if(finish<.5){
          bool gym=world.x>hall.x-12.52;
          float h=gym?world.y-hall.y:(local.y>=rise-.06?local.y-rise:local.y);
          bool outside=gym?max(abs(world.x-hall.x)-11.87,abs(world.z-hall.z)-9.87)>.0:
            max(abs(local.x+15.)-23.87,abs(local.z-.5)-13.37)>.0;
          if(outside){
            // Buff-rendered piers, inset brick spandrels and a stone base.
            if(h<(gym?2.87:.94)){
              vec2 brick=uv*vec2(2.56,6.4);
              brick.x+=mod(floor(brick.y),2.)*.5;
              paint=mix(vec3(.347,.144,.087),vec3(.58,.48,.35),.61*seam(brick));
            }
            if(h<.17)paint=vec3(.147,.142,.128);
          }else{
            float band=(gym?1.90:1.12)-h;
            if(band>0.)paint=vec3(.058,.211,.185);
            if(abs(band)<.044||h<.123)paint=vec3(.028,.072,.062);
            paint*=.7+.3*smoothstep(.0,.58,h);
          }
        }else if(finish<1.5){
          if(n.y>.5){
            if(world.x>hall.x-12.1)paint=court(world.xz-hall.xz);
            else{
              vec2 tile=local.xz/.67;
              float checker=mod(floor(tile.x)+floor(tile.y),2.);
              paint=mix(vec3(.64,.546,.428),vec3(.296,.224,.173),checker*.65);
              paint*=1.-.31*seam(tile);
            }
          }else paint=n.y<-.5?vec3(.675,.64,.526):vec3(.24,.229,.205);
        }else if(finish<2.5){
          if(n.y>.5)paint*=.94-.27*seam(local.xz*vec2(.36,1.37));
          else if(n.y<-.5)paint=vec3(.663,.65,.60);
        }else if(finish<3.5){
          vec2 v=world.xy-vec2(origin.x-17.44,origin.y+5.65);
          float r=length(v);
          if(r>.826)discard;
          paint=vec3(.89,.83,.687);
          if(r>.72||(r>.592&&cos(atan(v.y,v.x)*12.)>.88)||
             (v.y<.024&&v.y>-.52&&abs(v.x-.33*v.y)<.035)||
             (v.x<.024&&v.x>-.42&&abs(v.y+.55*v.x)<.043)||r<.07)paint=vec3(.021,.072,.064);
        }
        float shade=inShade(world,n);
        vec3 ambient=mix(vec3(.156,.175,.198),vec3(.525,.585,.641),.5+.5*n.y);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 light=ambient*(1.-.53*shade)+sun*vec3(1.24,1.097,.906)*(1.-shade);
        vec3 lit=paint*light*wear;
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function schoolGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const batch=new Batch(),surface:number[]=[]
  const {centre:{x,z},base,upper,gym}=exteriorSchool()
  let count=0
  function box(b:Box,tint:number,finish=4){
    batch.part(cube,tint,b.x,b.y,b.z,b.w,b.h,b.d)
    count+=cube.index!.count
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  const {walls,floors}=site.hall
  for(const b of floors)box(b,b.kind==='roof'?0x737b78:0x998b7e,b.kind==='roof'?2:1)
  for(const b of walls){
    if(b.kind==='rail')box(b,0x2c4844)
    else if(b.kind==='sill'&&Math.min(b.w,b.d)>.5)box(b,0x896341)
    else box(b,b.kind==='column'?0xbdb5a5:0xe0d4b9,0)
  }
  for(const step of site.sections[0].steps)box(step,0xb0a08b)
  const shell=count

  // Casings sit on the existing returns. Do not insert glass, vertical
  // bars across openings, or a second flat facade behind the windows.
  for(const b of walls){
    if(b.kind==='sill'&&Math.min(b.w,b.d)>.5){
      box({...b,y:b.y+b.h/2-.04,w:b.w+.075,d:b.d+.075,h:.08},0xbc9769)
      continue
    }
    if(b.kind!=='lintel'&&b.kind!=='sill')continue
    const along=b.w>b.d,span=Math.max(b.w,b.d),thick=Math.min(b.w,b.d)+.098
    const lintel=b.kind==='lintel',y=b.y+(lintel?-1:1)*(b.h/2-.047)
    box({...b,w:along?span+.174:thick,d:along?thick:span+.174,h:.094,y},0x48554f)
    if(!lintel)continue
    const floor=b.x>gym.x-gym.w/2-.3?gym.level:b.y>upper?upper:base
    const sill=walls.find(q=>q.kind==='sill'&&q.x===b.x&&q.z===b.z&&Math.abs(q.y-q.h/2-floor)<.01)
    const lo=floor+(sill?.h??0),hi=b.y-b.h/2
    for(const s of [-1,1]){
      const a=(span/2+.044)*s
      box({x:b.x+(along?a:0),y:(hi+lo)/2,z:b.z+(along?0:a),
        w:along?.088:thick,h:hi-lo,d:along?thick:.088},0x3b504a)
    }
  }
  for(const step of site.sections[0].steps){
    box({...step,y:step.y+step.h/2-.028,h:.044,w:step.w+.013,d:step.d+.013},0x655547)
  }
  // Narrow chalkboards against solid classroom partitions; flush boards
  // preserve the full width of both access stairs and each through door.
  for(const level of [base,upper])for(const wall of [-28.95,-18.47,-7.35,1.96])for(const row of [-9.54,10.22]){
    const board={x:x+wall-.142,y:level+1.64,z:z+row,w:.078,h:1.51,d:3.64}
    box(board,0xa67d4b)
    box({...board,x:board.x-.044,w:.022,h:1.356,d:3.48},0x203931)
  }
  // The recessed face is cut into the front pier, clear of the high
  // windows. Metal trusses stay well above the gym's walking surface.
  box({x:x-17.44,y:base+5.65,z:z-13.041,w:1.69,h:1.69,d:.084},0xffffff,3)
  for(const dx of [-8.5,-4.75,0,4.6,8.6]){
    for(const h of [.12,.55])box({x:gym.x+dx,y:gym.level+gym.head-.26-h,z:gym.z,
      w:.112,h:.093,d:gym.d-.54},0x3b4747)
    for(let i=-4;i<=4;i++)box({x:gym.x+dx,y:gym.level+gym.head-.59,z:gym.z+i*2,
      w:.072,h:.45,d:.072},0x505850)
  }
  const mesh=batch.mesh(schoolMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
