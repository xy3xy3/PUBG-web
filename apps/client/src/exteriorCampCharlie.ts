import * as T from 'three'
import {exteriorCampCharlie,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

export function campCharlieSite(camp=exteriorCampCharlie()){
  const parts=camp.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const buildingWalls=new Set(camp.buildings.flatMap(b=>b.walls))
  const edges=camp.walls.filter(w=>!buildingWalls.has(w))
  const model={walls:edges,floors:[],stairs:[],entry:camp.entry}
  // Back the chart below the saddle, including open grass beyond the plinths.
  return surveySite(edges.length?[...parts,{model,finish:'plaster'}]:parts,camp.paving,camp.clearings,true,[],0)
}

function weatheredConcrete(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
        return (1.-smoothstep(w*.29,w+.41*px,abs(fract(v+.5)-.5)))*(1.-smoothstep(.10,.58,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float h=world.y-level;
        vec2 wall=vec2(abs(n.x)>abs(n.z)?at.y:at.x,h);
        vec2 uv=abs(n.y)>.56?at:wall;
        float grain=texture2D(stone,uv*.43).g;
        float sand=texture2D(grit,uv*.29).r;
        float patina=texture2D(stone,uv*vec2(.247,.048)).r;
        vec3 paint=tint*clamp(.59+1.77*grain+.87*sand,.52,1.32);
        if(finish<.5){
          // Irregular water marks and bleed from the local laterite.
          float seep=1.-smoothstep(.05,1.16,h+3.12*patina);
          paint=mix(paint,paint*vec3(.68,.61,.49),seep*.69);
          paint*=.71+.29*smoothstep(.015,.20,patina);
          vec2 form=wall*vec2(.69,1.44);
          paint*=1.-.25*joint(form.x,.027)-.14*joint(form.y,.019);
        }else if(finish<1.5){
          paint*=1.-.30*max(joint(uv.x*.48,.019),joint(uv.y*.58,.019));
          if(n.y<-.61)paint*=.56;
        }else if(finish<2.5){
          paint=mix(paint,vec3(.196,.106,.064),.46*smoothstep(.106,.213,patina+.21*sand));
        }else{
          float water=1.-smoothstep(.09,.72,h+.90*grain);
          paint=mix(paint,vec3(.113,.104,.085),water*.39);
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.239,.253,.282),vec3(.621,.651,.627),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.50*shade)+sun*vec3(1.235,1.087,.927)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function campCharlieGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const {buildings}=exteriorCampCharlie(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let count=0,level=0
  function box(b:Box,coat:number,mode:number){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d);count+=cube.index!.count
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=buildings[i]
    if(!b){
      for(const w of model.walls){level=w.y-w.h/2;box(w,0x9e9d86,3)}
      continue
    }
    const pale=b.finish==='chalk-concrete',roof=b.roof
    const lightWall=pale?0xc5c7af:0xaab0aa,lowWall=pale?0xb6baaa:0xa49a92
    const slab=pale?0xb5b0a0:0x9f9e93
    level=b.base
    for(const f of model.floors)box(f,f.kind==='roof'?(pale?0x9f9f90:0x8c9390):slab,1)
    for(const w of model.walls){
      if(w.kind==='rail')box(w,0x536460,2)
      else if(w.kind==='column')box(w,pale?0xb8b4a4:0x979386,1)
      else if(w.kind==='partition'||w.kind==='lintel'&&Math.min(w.w,w.d)<.2)box(w,0xa9a695,3)
      else if(w.y>roof.y)box(w,0x90988d,1)
      else if(w.kind==='sill'&&Math.min(w.w,w.d)>.58)box(w,0x98836b,3)
      else box(w,b.upper!==undefined&&w.y>b.upper?lightWall:lowWall,0)
    }
    for(const t of steps){
      // Lower stair faces stay buried where the existing slope dips.
      box(t.y+t.h/2<=level+1e-5?{...t,y:t.y-.11,h:t.h+.22}:t,slab,1)
    }
  }
  const shell=count
  for(const [i,{model}] of site.sections.entries()){
    const b=buildings[i]
    if(!b)continue
    const r=b.roof,trim=b.finish==='chalk-concrete'?0x62716a:0x6c7470
    level=b.base
    box({...r,w:r.w+.083,d:r.d+.083,h:.108,y:r.y-.041},trim,2)
    for(const w of model.walls){
      if(w.kind!=='lintel'||Math.min(w.w,w.d)<.21)continue
      const across=w.w>w.d,span=Math.max(w.w,w.d),depth=Math.min(w.w,w.d)
      const high=w.y-w.h*.5,base=b.upper!==undefined&&high>b.upper?b.upper:b.base
      const sill=model.walls.find(s=>s.kind==='sill'&&s.x===w.x&&s.z===w.z&&Math.abs(s.y-s.h/2-base)<.01)
      const low=base+(sill?.h??0)
      if(high-low<.37||high-low>3.2)continue
      // No lower door lip. Faces and frames are built out along the solid,
      // so what looks open is also usable at either render distance.
      function rim(u:number,y:number,a:number,h:number,c:number,coat=trim){
        box({x:w.x+(across?u:0),z:w.z+(across?0:u),w:across?a:c,d:across?c:a,y,h},coat,2)
      }
      rim(0,high+.049,span+.186,.098,depth+.104)
      if(sill)rim(0,low-.068,span+.27,.136,depth+.189,0x9a9d90)
      for(const sign of [-1,1])rim(sign*(span/2+.046),(high+low)/2,.092,high-low,depth+.084)
    }
  }
  const mesh=batch.mesh(weatheredConcrete(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
