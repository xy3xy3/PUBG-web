import * as T from 'three'
import {exteriorRozhok,type CampHallBox,type RozhokBuilding} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
const finish={
  'grey-flat':{wall:0xb0b5a8,skirt:0x7b9585,roof:0x8c928b,trim:0x5a6760,base:0xa8a28f},
  'sand-plaster':{wall:0xc7a47f,skirt:0x966b53,roof:0xa15e45,trim:0xbca180,base:0xad8871},
  'blue-eave':{wall:0xbac0ad,skirt:0x93a19b,roof:0x869095,trim:0x476d84,base:0x969b94},
}

function slopeShade({roof:r,pitch}:RozhokBuilding):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,n=9
  return Array.from({length:n},(_,i)=>{
    const t=(i+.5)/n
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/n}
  })
}

export function rozhokSite(town=exteriorRozhok()){
  const parts=town.buildings.map(h=>({model:{...h,walls:h.walls.flatMap(dockRail)},finish:'plaster' as const}))
  // Retain the original northern bank, path textures and grass. Only
  // local architecture uses this small chart; nothing is imported.
  return surveySite(parts,[],town.clearings,true,town.buildings.flatMap(slopeShade),0)
}

function hillsideMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,datum;
      varying float paint,level;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;paint=surface;level=datum;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float paint,level;
      varying vec3 world,face,tint;
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      float joint(float p,float w){
        float step=fwidth(p);
        return (1.-smoothstep(.0,w+.37*step,abs(fract(p+.5)-.5)))*(1.-smoothstep(.11,.65,step));
      }
      void main(){
        vec3 n=normalize(face),toEye=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float above=world.y-level;
        vec2 line=vec2(abs(n.x)>abs(n.z)?at.y:at.x,above);
        vec2 p=abs(n.y)>.58?at:line;
        float speck=texture2D(stone,p*.262).r;
        float mottled=texture2D(grit,p*vec2(.312,.097)).g;
        vec3 tone=tint*clamp(.56+2.01*speck+1.73*mottled,.56,1.23);
        if(paint<.5){
          float waterline=1.-smoothstep(.05,.55,above+.42*mottled);
          tone=mix(tone,tone*vec3(.63,.67,.61),waterline);
          tone*=1.-.15*joint(line.x*.67,.011);
        }else if(paint<1.5){
          vec2 bricks=p*vec2(2.68,6.82);
          bricks.x+=mod(floor(bricks.y),2.)*.5;
          float bonds=max(joint(bricks.x,.042),joint(bricks.y,.050));
          tone=mix(tone,vec3(.295,.282,.242),bonds*.42);
        }else if(paint<2.5){
          tone*=1.-.25*max(joint(p.x*.46,.018),joint(p.y*.68,.022));
          if(n.y<-.58)tone*=.50;
        }else if(paint<3.5){
          vec2 tile=vec2(abs(n.x)>abs(n.z)?at.y:at.x,abs(n.x)>abs(n.z)?at.x:at.y)*vec2(3.13,4.56);
          tone*=1.-.21*joint(tile.x,.063)-.25*joint(tile.y,.074);
          tone*=1.-.15*fract(tile.y)*(1.-smoothstep(.10,.64,fwidth(tile.y)));
        }else if(paint<4.5){
          if(n.y>.68)tone*=1.-.42*max(joint(at.x*.46,.056),joint(at.y*4.08,.085));
          if(n.y<-.68)tone=vec3(.31,.295,.263)*(.81+.66*speck);
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.226,.255,.281),vec3(.656,.664,.625),.5+.5*n.y);
        vec3 lit=tone*(ambient*(1.-.51*shade)+sun*vec3(1.226,1.086,.919)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(toEye,toEye)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function rozhokGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const town=exteriorRozhok(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let count=0,level=0
  function mark(paint:number,elements:number){
    count+=elements
    while(surface.length<batch.vertexCount){surface.push(paint);datum.push(level)}
  }
  function box(b:Box,coat:number,style=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(style,36)
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=town.buildings[i],v=finish[b.finish]
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,b.finish==='blue-eave'?v.trim:v.roof,2)
        if(f===b.roof&&b.pitch){
          const roof=hippedRoof(f,b.pitch)
          batch.part(roof,v.roof,f.x,f.y+f.h/2,f.z)
          mark(3,roof.attributes.position.count)
          roof.dispose()
        }
      }else box(f,v.base,f.kind==='floor'||f.w>6&&f.d>6?4:2)
    }
    for(const t of steps)box(t,v.base,b.pitch?1:2)
    for(const w of model.walls){
      const outside=Math.abs(w.x-b.bounds.x)>b.bounds.w/2+.02||Math.abs(w.z-b.bounds.z)>b.bounds.d/2+.02
      if(w.kind==='rail')box(w,0x56645f,5)
      else if(w.kind==='sill'&&Math.min(w.w,w.d)>.5)box(w,0x8f7965,4)
      else if(outside&&w.kind==='sill')box(w,0xa39888,1)
      else if(w.kind==='partition'||Math.min(w.w,w.d)<.22)box(w,0xbdb6a9)
      else if(w.kind==='sill')box(w,v.skirt,b.pitch?1:0)
      else box(w,v.wall)
    }
  }
  const shell=count
  for(const [i,{model}] of site.sections.entries()){
    const b=town.buildings[i],v=finish[b.finish]
    level=b.base
    box({...b.roof,w:b.roof.w+.059,d:b.roof.d+.059,h:.108,y:b.roof.y+.032},v.trim,5)
    for(const lintel of model.walls){
      if(lintel.kind!=='lintel'||Math.min(lintel.w,lintel.d)<.22)continue
      const across=lintel.w>lintel.d,w=Math.max(lintel.w,lintel.d),d=Math.min(lintel.w,lintel.d)
      const head=lintel.y-lintel.h/2,base=b.upper!==undefined&&head>b.upper?b.upper:b.base
      const sill=model.walls.find(q=>q.kind==='sill'&&q.x===lintel.x&&q.z===lintel.z&&Math.abs(q.y-q.h/2-base)<.01)
      const foot=base+(sill?.h??0),height=head-foot
      function lip(u:number,y:number,span:number,t:number,h:number,coat:number){
        box({x:lintel.x+(across?u:0),z:lintel.z+(across?0:u),w:across?span:t,d:across?t:span,y,h},coat,5)
      }
      lip(0,head+.048,w+.174,d+.100,.096,v.trim)
      if(sill)lip(0,foot-.050,w+.225,d+.198,.100,b.pitch?0xaa9076:0xa1a69d)
      for(const sign of [-1,1])lip(sign*(w/2+.046),(head+foot)/2,.086,d+.103,height,v.trim)
    }
  }
  const mesh=batch.mesh(hillsideMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
