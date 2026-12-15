import * as T from 'three'
import {exteriorPaiNan,exteriorPaiNanRoutes,paiNanFrame,paiNanToWorld,type CampHallBox} from '@rift/game'
import {Batch,cube} from './scene/geometry.js'
import {dockRail} from './exteriorDocks.js'
import {hippedRoof} from './exteriorHip.js'
import {hallBounds,hallShadow,surveySite,type HallSite} from './exteriorHall.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type LocalBounds=Pick<Box,'x'|'z'|'w'|'d'>
type House=ReturnType<typeof exteriorPaiNan>[number]
type RoofPiece=NonNullable<House['roofPieces']>[number]
export function riverTownRoofPieces(b:House):readonly RoofPiece[]{
  return b.roofPieces??[{box:b.roof,pitch:b.pitch,role:'body'}]
}

const f=paiNanFrame
const projection=[.74*f.ux+.47*f.uz,.74*f.vx+.47*f.vz] as const
export const paiNanShadow=hallShadow.replace('vec2(.74,.47)',`vec2(${projection[0].toFixed(9)},${projection[1].toFixed(9)})`)
export type PaiNanRenderSite=HallSite&{localRiver:typeof paiNanFrame}
export const isLocalRiver=(site:HallSite|undefined):site is PaiNanRenderSite=>!!site&&'localRiver'in site

function worldBounds(b:LocalBounds){
  return {...paiNanToWorld(b.x,b.z),w:Math.abs(f.ux)*b.w+Math.abs(f.vx)*b.d,d:Math.abs(f.uz)*b.w+Math.abs(f.vz)*b.d}
}
function roofShadow(b:House){
  return riverTownRoofPieces(b).flatMap(({box:r,pitch:p})=>{
    const n=8
    if(p.h<=.001)return []
    return Array.from({length:n},(_,i)=>{
      const t=(i+.5)/n
      return {x:r.x,z:r.z,y:r.y+r.h*.5+p.h*t,w:r.w*(1-t)+2*p.a*t,d:r.d*(1-t)+2*p.c*t,h:p.h/n}
    })
  })
}

/** One orthographic shadow chart in the very same local frame as the
 * two banks' collision. World AABB is used only by view culling/trees. */
export function riverTownSite(buildings=exteriorPaiNan()):PaiNanRenderSite|undefined{
  if(!buildings.length)return
  const parts=buildings.map(model=>({model:{...model,walls:model.walls.flatMap(dockRail)},finish:model.finish}))
  const footprint=buildings.map(hallBounds)
  const routes=exteriorPaiNanRoutes()
  const paving=[...routes.paving,...buildings.flatMap(b=>b.doors.map(({entry,inside,width})=>({
    x:(entry.x*2+inside.x)/3,z:(entry.z*2+inside.z)/3,
    w:Math.abs(entry.x-inside.x)>Math.abs(entry.z-inside.z)?Math.min(4.5,Math.abs(entry.x-inside.x)+.7):width+.72,
    d:Math.abs(entry.z-inside.z)>Math.abs(entry.x-inside.x)?Math.min(4.5,Math.abs(entry.z-inside.z)+.7):width+.72,
  })))]
  const site=surveySite(parts,paving,footprint.map(worldBounds),true,buildings.flatMap(roofShadow),-18,projection)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  const {data,width:n}=sunHeight.value.image
  // Local hardpacked paths follow the shared cut banks; no broad dirt
  // rectangle or a material-only shore in the water.
  for(let k=1;k<data.length;k+=2)data[k]=0
  for(const q of paving){
    const l=Math.max(0,Math.floor((q.x-q.w*.5-1.93-ox)/step)),r=Math.min(n-1,Math.ceil((q.x+q.w*.5+1.93-ox)/step))
    const top=Math.max(0,Math.floor((q.z-q.d*.5-1.93-oz)/step)),bottom=Math.min(n-1,Math.ceil((q.z+q.d*.5+1.93-oz)/step))
    for(let j=top;j<=bottom;j++)for(let i=l;i<=r;i++){
      const x=ox+(i+.5)*step,z=oz+(j+.5)*step
      const u=x+.36*Math.sin(z*.48+x*.24)+.14*Math.sin(z*.92-x*.31)
      const v=z+.49*Math.sin(x*.48-z*.19)+.13*Math.sin(x*.72+z*.81)
      const t=Math.max(0,Math.min(1,(1.19-Math.max(Math.abs(u-q.x)-q.w*.5,Math.abs(v-q.z)-q.d*.5))/1.78))
      const k=2*(j*n+i)+1,wear=t*t*(3-2*t)*(.87+.13*Math.sin(x*.32+z*.23+.7*Math.sin(z*.79)))
      data[k]=Math.max(data[k],Math.round(255*wear))
    }
  }
  return {...site,bounds:worldBounds(site.bounds),localRiver:f}
}

function riverMaterial(site:HallSite,light:Light,wall:T.Texture,detail:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,wall:{value:wall},detail:{value:detail},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 localPosition,localFace,world,face,tint;
      void main(){
        localPosition=position;localFace=normal;tint=color;finish=surface;level=datum;
        world=(modelMatrix*vec4(position,1.)).xyz;
        face=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:paiNanShadow+`
      varying float finish,level;
      varying vec3 localPosition,localFace,world,face,tint;
      uniform sampler2D wall,detail;
      uniform float density;
      uniform vec3 fogTint;
      float join(float x,float width){
        float pixelFoot=fwidth(x);
        return (1.-smoothstep(width*.39,width+.47*pixelFoot,abs(fract(x+.5)-.5)))*(1.-smoothstep(.09,.53,pixelFoot));
      }
      void main(){
        vec3 n=normalize(face),q=normalize(localFace),delta=world-cameraPosition;
        vec2 place=localPosition.xz-courtyard.xy;
        float h=localPosition.y-level;
        vec2 upright=vec2(abs(q.x)>abs(q.z)?place.y:place.x,h),uv=abs(q.y)>.60?place:upright;
        float rough=texture2D(wall,uv*.41).r;
        float grain=texture2D(detail,uv*.377).g;
        float waterStain=texture2D(wall,uv*vec2(.26,.081)+.12).g;
        float patches=texture2D(wall,uv*.093+vec2(.39,.17)).r;
        vec3 paint=tint*clamp(.60+1.88*rough+1.08*grain,.53,1.40);
        if(finish<.5){
          float weather=1.-smoothstep(.11,1.02,h+.66*patches+.62*waterStain);
          paint=mix(paint,paint*vec3(.52,.65,.57),.53*weather);
          paint=mix(paint,paint*vec3(.76,.66,.53),.44*smoothstep(.13,.26,waterStain+.35*grain));
          paint*=.86+.22*smoothstep(.086,.24,rough+.51*grain);
        }else if(finish<1.5){
          float strips=upright.x*5.7;
          float hue=fract(sin(floor(strips)*3.211)*28.83);
          float fibre=texture2D(detail,upright*vec2(2.47,.084)).r;
          paint*=.68+1.34*fibre+.17*hue-.39*join(strips,.063);
          paint*=1.-.18*join(h*.49+hue*.92,.024);
          paint=mix(paint,paint*vec3(.52,.62,.50),.38*smoothstep(.11,.25,waterStain+.37*patches));
        }else if(finish<2.5){
          vec2 p=abs(q.x)>abs(q.z)?place.yx:place;
          float rib=p.x*6.13,fold=.5+.5*cos(rib*6.283185);
          float sheetTone=fract(sin(floor(p.x*.59)*.72+floor(p.y*.77)*2.75)*485.91);
          paint*=.76+.30*fold*(1.-smoothstep(.079,.50,fwidth(rib)))+.18*sheetTone;
          paint*=1.-.25*join(p.x*.59,.02)-.14*join(p.y*.77,.027);
          paint=mix(paint,paint*vec3(1.04,.80,.62),.46*smoothstep(.13,.25,waterStain+.37*patches+.28*grain));
          if(q.y<-.64)paint*=.64;
        }else if(finish<3.5){
          float dirt=1.-smoothstep(.014,.63,h+.81*patches+.34*grain);
          paint*=.78+.28*smoothstep(.067,.241,rough+.54*grain);
          paint=mix(paint,paint*vec3(.61,.69,.51),.62*dirt);
        }else{
          paint*=.84+.23*grain-.43*join(place.y*4.42,.052);
          if(q.y<-.58)paint*=.62;
        }
        float shade=inShade(localPosition,q),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.258,.280,.281),vec3(.650,.657,.630),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.42*shade)+sun*vec3(1.167,1.087,.941)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

const palette={
  timber:{wall:0x8c7863,roof:0x787267},plaster:{wall:0xa4a398,roof:0x818484},
  blue:{wall:0x83978e,roof:0x788680},rust:{wall:0x9a8d76,roof:0x836c5b},
} as const

export function riverTownGeometry(site:HallSite,light:Light,wall:T.Texture,detail=wall){
  const buildings=exteriorPaiNan(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,indices:number){
    count+=indices
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode:number){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d);mark(mode,cube.index!.count)
  }
  // Structural indices for both banks always precede any near dressing,
  // so one batch exposes a stable shell prefix at distance.
  for(const [i,b] of buildings.entries()){
    const {model,steps}=site.sections[i],tone=palette[b.finish],wood=b.finish==='timber'
    level=b.base
    const roofPieces=new Map(riverTownRoofPieces(b).map(piece=>[piece.box,piece]))
    for(const q of model.floors){
      const piece=roofPieces.get(q),roofCoat=piece?.role==='cover'?0x737d78:tone.roof
      box(q,q.kind==='roof'?roofCoat:q.kind==='floor'?0x94836e:0xa09b8b,q.kind==='roof'?2:q.kind==='floor'?4:3)
      if(piece&&piece.pitch.h>.001){
        // Shared body and lower cover profiles are structural in both
        // detail distances. One physical plate, one mesh, one caster.
        const {pitch}=piece,hip=hippedRoof(q,pitch,pitch.a>0)
        batch.part(hip,roofCoat,q.x,q.y+q.h*.5,q.z)
        mark(2,hip.attributes.position.count);hip.dispose()
      }
    }
    for(const q of model.walls){
      const frame=q.kind==='rail'||q.kind==='column'
      box(q,frame?(wood?0x6d5b4a:0x74766d):tone.wall,frame?(wood?1:3):wood?1:0)
    }
    for(const t of steps){
      const b=t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.068,h:t.h+.136}:t
      box(b,wood?0x837460:0xa4a096,wood?4:3)
    }
  }
  const shell=count
  // Keep door and roof-edge details modest even with a full river village.
  for(const [i,b] of buildings.entries()){
    const {model}=site.sections[i]
    const wood=b.finish==='timber'
    level=b.base
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.14)continue
      const across=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d)
      const head=q.y-q.h*.5
      const activeDoor=b.doors.some(a=>Math.hypot(q.x-a.inside.x,q.z-a.inside.z)<2.2)
      if(!activeDoor)continue
      const color=wood?0x655548:0x929589
      box({x:q.x,y:head+.038,z:q.z,w:across?w+.14:d+.055,d:across?d+.055:w+.14,h:.076},color,wood?1:0)
    }
  }
  const mesh=batch.mesh(riverMaterial(site,light,wall,detail))
  mesh.position.set(f.x,0,f.z);mesh.rotation.y=f.yaw
  mesh.castShadow=mesh.receiveShadow=false
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  return {mesh,shell}
}
