import * as T from 'three'
import {exteriorYasnaya,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type District=ReturnType<typeof exteriorYasnaya>

function roofShade({roof:r,pitch}:District['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,tiers=10
  return Array.from({length:tiers},(_,i)=>{
    const t=(i+.5)/tiers
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/tiers}
  })
}

export function yasnayaSite(town=exteriorYasnaya()){
  const parts=town.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const buildingWalls=new Set(town.buildings.flatMap(b=>b.walls))
  const court={walls:town.walls.filter(w=>!buildingWalls.has(w)),floors:[],stairs:[],entry:town.entry}
  const yard=surveySite([...parts,{model:court,finish:'plaster'}],[],town.clearings,true,town.buildings.flatMap(roofShade),0)
  return {...yard,paleTracks:town.paving}
}

function apartmentMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
      float joint(float v,float w){
        float px=fwidth(v);
        return (1.-smoothstep(w*.48,w+px*.33,abs(fract(v+.5)-.5)))*(1.-smoothstep(.12,.67,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float raised=world.y-level;
        vec2 vertical=vec2(abs(n.x)>abs(n.z)?at.y:at.x,raised);
        vec2 uv=abs(n.y)>.53?at:vertical;
        float grain=texture2D(stone,uv*.358).r;
        float chips=texture2D(grit,uv*.246).g;
        float streak=texture2D(stone,uv*vec2(.235,.063)).g;
        vec3 paint=tint*clamp(.59+2.05*grain+1.23*chips,.56,1.32);
        if(finish<.5){
          // Broken plaster exposes some brick through the lower damp band.
          vec2 brick=vertical*vec2(2.73,6.8);
          brick.x+=.5*mod(floor(brick.y),2.);
          vec3 base=mix(vec3(.285,.175,.122),vec3(.336,.305,.262),
            .58*max(joint(brick.x,.055),joint(brick.y,.069)));
          float damp=1.-smoothstep(.0,.68,raised+.85*streak);
          paint=mix(paint,paint*vec3(.60,.68,.66),damp);
          paint=mix(paint,base,smoothstep(.092,.17,grain+.35*chips)*.36*damp);
          paint*=.84+.16*smoothstep(.02,.13,streak);
        }else if(finish<1.5){
          vec2 panel=uv*vec2(.61,.92);
          paint*=1.-.25*max(joint(panel.x,.012),joint(panel.y,.022));
          if(n.y<-.6)paint*=.65;
        }else if(finish<2.5){
          vec2 axis=abs(n.x)>abs(n.z)?at.yx:at;
          vec2 tile=axis*vec2(2.85,4.46);
          tile.x+=.48*mod(floor(tile.y),2.);
          paint*=1.-.33*joint(tile.x,.061)-.27*joint(tile.y,.071);
          paint*=1.-.12*fract(tile.y)*(1.-smoothstep(.08,.57,fwidth(tile.y)));
        }else if(finish<3.5){
          vec2 plank=at*vec2(.48,5.28);
          plank.x+=floor(plank.y)*.42;
          if(n.y>.6)paint*=1.-.48*max(joint(plank.x,.033),joint(plank.y,.059));
          else if(n.y<-.6)paint*=.72;
        }else if(finish<4.5){
          paint=mix(paint,vec3(.173,.107,.076),.27*smoothstep(.08,.185,grain+.18*chips));
        }else{
          vec2 brick=vertical*vec2(3.14,8.72);
          brick.x+=.5*mod(floor(brick.y),2.);
          float mortar=max(joint(brick.x,.073),joint(brick.y,.082));
          paint=mix(paint*(.87+.19*smoothstep(.026,.15,grain)),vec3(.313,.271,.235),.63*mortar);
          paint*=.57+.43*smoothstep(.10,.8,raised+.6*streak);
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.26,.268,.284),vec3(.621,.638,.614),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.51*shade)+sun*vec3(1.24,1.105,.943)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

// Shell and near details share one indexed draw. Only the lightweight
// exterior joinery vanishes beyond the survey's near geometry range.
export function yasnayaGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const town=exteriorYasnaya(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,length:number){
    count+=length
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,color:number,mode=1){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,{model,steps}] of site.sections.slice(0,-1).entries()){
    const b=town.buildings[i],house=b.finish==='warm-plaster',r=b.roof
    level=b.base
    const wall=house?0xbab19b:0xac715c,base=house?0x8b8274:0x929189
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,house?0x77634d:0x8b8b83)
        if(f===r&&b.pitch){
          const roof=hippedRoof(f,b.pitch)
          batch.part(roof,0x905c47,f.x,f.y+f.h/2,f.z)
          mark(2,roof.attributes.position.count)
          roof.dispose()
        }
      }else if(house&&f===model.floors[0])box(f,0xa38a6c,3)
      else box(f,base)
    }
    for(const w of model.walls){
      if(w.kind==='rail')box(w,0x58645c,4)
      else if(w.kind==='column')box(w,0xa29a89)
      else if(w.y>=r.y)box(w,0x9b9785)
      else if(w.kind==='sill'&&Math.min(w.w,w.d)>.5)box(w,0x8d7a62,3)
      else if(w.kind==='partition'||w.kind==='lintel'&&Math.min(w.w,w.d)<.21)box(w,house?0xc0baac:0xa29f94,0)
      else box(w,wall,house?0:5)
    }
    for(const t of steps){
      // Step tops remain input from the corresponding walking ramp.
      box(t.y+t.h/2<level+.00001?{...t,y:t.y-.11,h:t.h+.22}:t,0xa59e88)
    }
  }
  for(const b of site.sections.at(-1)!.model.walls){
    level=b.y-b.h/2
    box(b,0xaaa08c)
  }
  const shell=count
  for(const [i,{model}] of site.sections.slice(0,-1).entries()){
    const b=town.buildings[i],house=b.pitch!==undefined,r=b.roof
    level=b.base
    const frame=house?0x696b5c:0xb1ae9e
    box({...r,w:r.w+.081,d:r.d+.081,h:.12,y:r.y-.029},house?0x695d51:0x666b66,4)
    if(!house&&b.upper!==undefined){
      const r0=b.bounds
      // Light masonry string course is against the slab edge; no door is crossed.
      for(const sign of [-1,1]){
        box({x:r0.x,z:r0.z+sign*(r0.d/2+.03),y:b.upper-.095,w:r0.w,h:.16,d:.071},0xb7a68e)
        box({x:r0.x+sign*(r0.w/2+.03),z:r0.z,y:b.upper-.095,w:.071,h:.16,d:r0.d},0xb7a68e)
      }
    }
    for(const t of model.walls){
      if(t.kind!=='lintel'||Math.min(t.w,t.d)<.21)continue
      const across=t.w>t.d,span=Math.max(t.w,t.d),depth=Math.min(t.w,t.d)
      const head=t.y-t.h/2
      const base=Math.max(...model.floors.filter(f=>f.kind!=='roof')
        .map(f=>f.y+f.h/2).filter(y=>head-y>1.55&&head-y<3.4),b.base)
      const sill=model.walls.find(s=>s.kind==='sill'&&s.x===t.x&&s.z===t.z&&Math.abs(s.y-s.h/2-base)<.01)
      const foot=base+(sill?.h??0),height=head-foot
      const exterior=house||Math.abs(t.x-b.bounds.x)>b.bounds.w/2-.46||Math.abs(t.z-b.bounds.z)>b.bounds.d/2-.46
      if(!exterior||height<.35||height>3.35)continue
      function edge(u:number,y:number,w:number,h:number,d:number,color=frame){
        box({x:t.x+(across?u:0),z:t.z+(across?0:u),w:across?w:d,d:across?d:w,y,h},color,4)
      }
      edge(0,head+.054,span+.194,.108,depth+.093)
      if(sill)edge(0,foot-.065,span+.246,.130,depth+.185,0xc2bdae)
      for(const sign of [-1,1])edge(sign*(span/2+.049),(head+foot)/2,.098,height,depth+.084)
    }
  }
  const mesh=batch.mesh(apartmentMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
