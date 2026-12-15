import * as T from 'three'
import {exteriorPochinki,exteriorPochinkiSouth,type CampHallBox,type PochinkiHouse} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

const palette={
  'red-brown':{brick:0x98503d,wall:0xb68469,roof:0x695146,trim:0xc9bb9e,frame:0x51544d},
  'blue-grey':{brick:0x8e8780,wall:0xa6b3af,roof:0x46596a,trim:0xd4cdc0,frame:0x5d5a48},
  'ochre':{brick:0x8a6554,wall:0xc9a87b,roof:0x765b45,trim:0xdfcab0,frame:0x44585b},
  'grey-flat':{brick:0x9c8470,wall:0xc6c0b4,roof:0x8a8e88,trim:0xaca597,frame:0x494f4b},
}

function pitchedShadow({roof:b,pitch}:PochinkiHouse):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=8
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count
    return {x:b.x,z:b.z,y:b.y+b.h*.5+t*h,w:b.w*(1.-t)+2*a*t,d:b.d*(1.-t)+2*c*t,h:h/count}
  })
}

type PochinkiAssembly=Pick<ReturnType<typeof exteriorPochinki>,'houses'|'walls'|'paving'|'clearings'|'entry'>
type PochinkiArtSite=HallSite&{houses:readonly PochinkiHouse[]}
const hasHomes=(site:HallSite):site is PochinkiArtSite=>'houses' in site

function townSite(town:PochinkiAssembly,localSouth=false){
  const owns=new Set(town.houses.flatMap(h=>h.walls))
  const courts=town.walls.filter(b=>!owns.has(b))
  const sections=[
    ...town.houses.map(h=>({model:{...h,walls:h.walls.flatMap(b=>b.kind==='rail'&&b.y>h.roof.y-b.h/2?[b]:dockRail(b))},
      finish:'plaster' as const})),
    {model:{walls:courts,floors:[],stairs:[],entry:town.entry},finish:'plaster' as const}
  ]
  const minReceiver=Math.min(...town.houses.map(h=>h.base))-(localSouth?9:7)
  const shade=town.houses.flatMap(pitchedShadow)
  const site=localSouth?surveySite(sections,town.paving,town.clearings,true,shade,minReceiver,undefined,512):
    surveySite(sections,town.paving,town.clearings,true,shade,minReceiver)
  return {...site,houses:town.houses}
}
export function pochinkiSite(town=exteriorPochinki()){
  return {...townSite(town),street:town.street}
}
export function pochinkiSouthSite(town=exteriorPochinkiSouth()){
  return {...townSite(town,true),pochinkiSouthSurface:true as const}
}

export const pochinkiSouthGroundTint=`
  float clearRoad=1.-smoothstep(.16,.41,road);
  float yardEdge=smoothstep(.004,.181,pad);
  float sandGrain=smoothstep(.046,.236,.69*grain.r+.67*rock.r);
  float scuff=smoothstep(.11,.224,.86*grass.g+.43*cover.g+.18*change);
  vec3 silt=mix(vec3(.133,.116,.086),vec3(.200,.167,.122),sandGrain);
  vec3 gravel=mix(vec3(.132,.133,.116),vec3(.190,.187,.163),sandGrain);
  vec3 yardColor=mix(silt,gravel,smoothstep(.48,.80,pad+.27*change)*.67);
  float trample=yardEdge*smoothstep(.13,.57,pad+.38*change)*clearRoad*(.88-.39*scuff);
  lit=mix(lit,yardColor,trample);
`

function townMaterial(site:HallSite,light:Sun,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},fogTint:light.fogTint,density:light.density},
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
      float joints(vec2 p,float width){
        vec2 dist=abs(fract(p+.5)-.5);
        float band=length(fwidth(p));
        return (1.-smoothstep(.0,width+band*.28,min(dist.x,dist.y)))*(1.-smoothstep(.13,.64,band));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        float height=world.y-level;
        vec2 site=world.xz-courtyard.xy;
        vec2 faceUV=vec2(abs(n.x)>abs(n.z)?site.y:site.x,height);
        vec2 uv=abs(n.y)>.65?site:faceUV;
        float grain=texture2D(grit,uv*.365).g;
        float coarse=texture2D(stone,uv*.158).r;
        float wear=clamp(.50+1.36*grain+2.7*coarse,.48,1.21);
        vec3 paint=tint*wear;
        if(finish<.5){
          paint*=1.-.29*joints(uv*1.32,.022);
          paint*=.79+.21*smoothstep(-1.15,.55,height);
        }else if(finish<1.5){
          // Lower damp plaster and bleached patches in the weathered lime.
          float low=1.-smoothstep(.07,.62,height+coarse*1.4);
          paint=mix(paint,vec3(.088,.084,.074),low*.52);
          paint*=.83+.17*smoothstep(.18,.58,height);
        }else if(finish<2.5){
          vec2 brick=faceUV*vec2(2.66,6.92);
          brick.x+=.5*mod(floor(brick.y),2.);
          float line=joints(brick,.045);
          paint=mix(paint,vec3(.352,.315,.271)*(1.+.18*coarse),line*.69);
          paint*=.72+.28*smoothstep(.02,.66,height);
        }else if(finish<3.5){
          vec2 roofUV=vec2(abs(n.x)>abs(n.z)?site.y:site.x,abs(n.x)>abs(n.z)?site.x:site.y);
          vec2 tile=roofUV*vec2(3.20,4.22);
          float edge=1.-smoothstep(.05,.48,length(fwidth(tile)));
          paint*=1.-.25*edge*joints(tile,.052)-.13*edge*fract(tile.y);
          paint=mix(paint,vec3(.17,.165,.14),smoothstep(.09,.18,coarse)*.17);
        }else if(finish<4.5){
          vec2 plank=site*vec2(.48,5.30);
          plank.x+=.39*floor(plank.y);
          if(n.y>.65)paint*=1.-.51*joints(plank,.067);
          if(n.y<-.65)paint=vec3(.36,.321,.269)*(1.+.16*coarse);
        }else if(finish>5.5){
          float row=height*9.8;
          float rib=1.-smoothstep(.25,.72,fwidth(row));
          paint*=1.-rib*.37*smoothstep(.43,.91,fract(row));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.23,.259,.29),vec3(.649,.66,.638),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.54*shade)+sun*vec3(1.22,1.097,.90)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function pochinkiGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const batch=new Batch(),surface:number[]=[],datum:number[]=[]
  const homes=hasHomes(site)?site.houses:exteriorPochinki().houses,iron=0x485451
  let count=0,level=0
  function add(finish:number,indices:number){
    count+=indices
    while(surface.length<batch.vertexCount){surface.push(finish);datum.push(level)}
  }
  function box(b:Box,tint:number,finish=5){
    batch.box(tint,b.x,b.y,b.z,b.w,b.h,b.d)
    add(finish,36)
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const house=homes[i]
    if(!house){
      for(const b of model.walls){
        level=b.y-b.h*.5
        box(b,0x998472,2)
        box({...b,w:b.w+.06,d:b.d+.06,h:.09,y:b.y+(b.h-.09)/2},0xa09b89,0)
      }
      continue
    }
    level=house.base
    const paint=palette[house.finish]
    for(const b of model.floors){
      if(b.kind==='roof'){
        box(b,house.pitch?0x625b51:paint.roof,0)
        if(b===house.roof&&house.pitch){
          const g=hippedRoof(b,house.pitch)
          batch.part(g,paint.roof,b.x,b.y+b.h/2,b.z)
          add(3,g.attributes.position.count)
          g.dispose()
        }
      }else if((b.w>7&&b.d>7)||b.kind==='floor')box(b,0x977c5f,4)
      else box(b,0xaea493,0)
    }
    for(const b of model.walls){
      if(b.kind==='rail'){
        box(b,b.y>house.roof.y?paint.trim:iron,b.y>house.roof.y?1:5)
      }else if(b.kind==='column')box(b,paint.trim,0)
      else if(b.kind==='sill'&&Math.min(b.w,b.d)>.64)box(b,0x715846,4)
      else if(Math.min(b.w,b.d)<.2)box(b,0xb8a894,1)
      else box(b,house.finish==='red-brown'?paint.brick:paint.wall,house.finish==='red-brown'?2:1)
    }
    for(const b of steps)box(b,0xa99d8a,0)
  }
  const shell=count
  for(const [i,house] of homes.entries()){
    const {base,upper,roof,finish,pitch}=house,paint=palette[finish]
    const {model}=site.sections[i]
    level=base
    box({...roof,w:roof.w+.085,d:roof.d+.085,y:roof.y+.04,h:.101},paint.frame)
    for(const b of model.walls){
      if(b.kind==='column'){
        box({...b,y:b.y+b.h/2-.072,w:b.w+.074,d:b.d+.074,h:.144},paint.trim,0)
        continue
      }
      if(b.kind!=='lintel'||Math.min(b.w,b.d)<.2)continue
      const across=b.w>b.d,span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d)
      const head=b.y-b.h/2,foot=upper!==undefined&&head>upper?upper:base
      const sill=model.walls.find(q=>q.kind==='sill'&&q.x===b.x&&q.z===b.z&&Math.abs(q.y-q.h/2-foot)<.01)
      const low=foot+(sill?.h??0),h=head-low
      const side=Math.sign(across?b.z-roof.z:b.x-roof.x)
      function frame(u:number,v:number,w:number,d:number,y:number,h:number,tint:number,mode=5){
        box({x:b.x+(across?u:v),z:b.z+(across?v:u),w:across?w:d,d:across?d:w,y,h},tint,mode)
      }
      frame(0,0,span+.173,depth+.078,head+.043,.086,paint.trim)
      if(sill)frame(0,side*.056,span+.23,depth+.161,low-.064,.128,paint.trim,0)
      for(const sign of [-1,1]){
        frame(sign*(span/2+.0415),0,.080,depth+.092,(head+low)/2,h,paint.frame)
        if(sill&&pitch&&finish!=='blue-grey')
          frame(sign*(span/2+.308),side*(depth/2+.049),.332,.085,(head+low)/2,h,paint.frame,6)
      }
    }
    // Small downpipes carry the grey slab and porch eaves into the curb.
    const {x,z,w,d}=model.floors[0]
    const high=roof.y-roof.h*.5
    const pipe={x:x+w*.5-.22,z:z-d*.5-.071,w:.086,d:.086}
    box({...pipe,y:(high+base)/2,h:high-base},paint.frame)
    for(const y of [base+.61,high-.39])box({...pipe,y,w:.119,d:.119,h:.062},paint.trim)
  }
  const mesh=batch.mesh(townMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
