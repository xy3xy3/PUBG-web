import * as T from 'three'
import {exteriorCampAlpha,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch} from './scene/geometry.js'

type Block=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

export function campAlphaSite(camp=exteriorCampAlpha()){
  const models=camp.buildings.map(model=>({model,finish:'plaster' as const}))
  // Hold the chart on the solids, not on the whole approach from the
  // regional road. Terrain keeps its original material and sampler budget.
  const site=surveySite(models,[],camp.clearings,true,[],0)
  return {...site,paleTracks:camp.paving}
}

function alphaMaterial(site:HallSite,light:Sun,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,plinth;
      varying float finish,level;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=plinth;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish,level;
      varying vec3 world,face,tint;
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      float line(float x,float width){
        float px=fwidth(x);
        return (1.-smoothstep(.0,width+.31*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.11,.56,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float raised=world.y-level;
        vec2 vertical=vec2(abs(n.x)>abs(n.z)?at.y:at.x,raised);
        vec2 uv=abs(n.y)>.66?at:vertical;
        float pores=texture2D(stone,uv*.314).g;
        float dust=texture2D(grit,uv*.163).r;
        float patina=texture2D(stone,uv*vec2(.155,.026)).r;
        vec3 paint=tint*clamp(.65+1.95*pores+.59*dust,.61,1.30);
        if(finish<.5){
          float low=1.-smoothstep(.09,.83,raised+.83*patina);
          paint=mix(paint,vec3(.128,.136,.114),low*.51);
          if(abs(n.y)<.5){
            // Slight board joins and rain streaks, not tiled masonry.
            paint*=1.-.15*line(vertical.x*.51,.015);
            paint*=.84+.16*smoothstep(.024,.141,patina);
          }else{
            paint*=1.-.22*max(line(at.x*.38,.011),line(at.y*.46,.013));
          }
        }else if(finish<1.5){
          // Flat cement slabs retain a faded mineral surface and one gentle
          // run of sealing seams. Recessed slab soffits stay darker.
          paint*=1.-.34*max(line(uv.x*.41,.016),line(uv.y*.46,.011));
          paint*=.81+.19*smoothstep(.01,.12,pores);
          if(n.y<-.6)paint*=.66;
        }else if(finish<2.5){
          float pitch=(abs(n.y)>.52?at.y:vertical.x)*4.63;
          float range=1.-smoothstep(.06,.61,fwidth(pitch));
          paint*=1.-.31*range*smoothstep(.35,.88,cos(pitch*6.283));
          paint=mix(paint,vec3(.259,.119,.064),.39*smoothstep(.09,.19,patina+.37*pores));
          if(n.y<-.6)paint*=.57;
        }else if(finish<3.5){
          vec2 tile=uv*vec2(.88,4.85);
          tile.x+=.38*floor(tile.y);
          paint*=1.-.40*max(line(tile.x,.034),line(tile.y,.061));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.216,.251,.286),vec3(.65,.656,.608),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.54*shade)+sun*vec3(1.27,1.10,.918)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function campAlphaGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const batch=new Batch(),surface:number[]=[],plinth:number[]=[]
  const models=exteriorCampAlpha().buildings,iron=0x4e5a55
  let level=0,count=0
  function box(b:Block,coat:number,mode=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    count+=36
    while(surface.length<batch.vertexCount){surface.push(mode);plinth.push(level)}
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const spec=models[i],sheet=spec.finish==='corrugated',helper=i!==0&&!sheet
    const cement=helper?0x9b9f92:0xb8b6a5
    level=spec.base
    for(const b of model.floors){
      if(b.kind==='roof')box(b,sheet?0x87908b:helper?0x95978e:0xa8aba0,sheet?2:1)
      else box(b,sheet?0x9e8a70:0xa8a38f,sheet&&b.kind==='floor'?3:0)
    }
    for(const b of model.walls){
      if(b.kind==='column')box(b,sheet?iron:cement,sheet?4:0)
      else if(b.kind==='rail')box(b,sheet?0x665b47:0x828a7d,sheet?4:0)
      else if(b.kind==='partition'&&Math.min(b.w,b.d)>.5)box(b,0x8b785a,3)
      else box(b,sheet?0x788379:cement,sheet?2:0)
    }
    for(const b of steps)box(b,helper?0xa29d8a:0xb3a896)
  }
  const shell=count
  for(const [i,{model,steps}] of site.sections.entries()){
    const spec=models[i],sheet=spec.finish==='corrugated'
    level=spec.base
    for(const b of model.floors){
      if(b.kind!=='roof')continue
      box({...b,w:b.w+.075,d:b.d+.075,y:b.y-b.h/2+.066,h:.105},sheet?0x5e5f50:0x727b73,sheet?2:4)
    }
    for(const b of model.walls){
      if(b.kind==='column'){
        box({...b,w:b.w+.10,d:b.d+.10,h:.14,y:b.y+b.h/2-.071},iron,4)
        continue
      }
      if(b.kind!=='lintel'||Math.min(b.w,b.d)<.20)continue
      // Structural doors and windows retain their width: every frame
      // sits outside the shared opening, including its lower sill.
      const across=b.w>b.d,span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d)
      const sy=b.y-b.h/2
      const sill=model.walls.find(k=>k.kind==='sill'&&k.x===b.x&&k.z===b.z)
      const y=sill?sill.y+sill.h/2:level,h=sy-y
      if(h<.35||h>3.3||sheet&&span>7)continue
      function edge(u:number,w:number,d:number,y:number,h:number,color=iron){
        box({x:b.x+(across?u:0),z:b.z+(across?0:u),w:across?w:d,d:across?d:w,y,h},color,4)
      }
      edge(0,span+.17,depth+.083,sy+.040,.080)
      if(sill)edge(0,span+.21,depth+.16,y-.062,.124,0x888777)
      for(const sign of [-1,1])edge(sign*(span/2+.042),.080,depth+.088,(sy+y)/2,h)
    }
    for(const b of steps){
      if(b.h<.08)continue
      const w=b.w>b.d?b.w-.05:b.w*.63,d=b.d>b.w?b.d-.05:b.d*.63
      box({...b,h:.037,y:b.y+b.h/2-.035,w,d},0xa7a08b)
    }
  }
  const mesh=batch.mesh(alphaMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('plinth',new T.Float32BufferAttribute(plinth,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
