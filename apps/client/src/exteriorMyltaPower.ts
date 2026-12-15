import * as T from 'three'
import {exteriorMyltaPower,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Facility=ReturnType<typeof exteriorMyltaPower>

function raisedShade({roof:r,pitch}:Facility['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=10
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/count}
  })
}

type LandmarkTower=Facility['towers'][number]
// Low-poly ornamental silhouettes; no equipment, controls or interiors.
function towerMesh({radius,height,fragment}:LandmarkTower) {
  const profile=fragment?
    [[1,0],[1,.13],[.94,.38],[.88,.71],[.855,.99],[.821,1]] :
    [[1,0],[.985,.045],[.878,.21],[.747,.46],[.699,.69],[.731,.86],[.803,.98],[.826,1]]
  const r=profile.at(-1)![0]*radius
  const shape=[new T.Vector2(radius,-1.4),...profile.map(([a,y])=>new T.Vector2(a*radius,y*height))]
  const skin=new T.LatheGeometry(shape,16)
  const broken=(x:number,z:number)=>{
    const theta=Math.atan2(x,z)
    return fragment?height*.23*Math.max(0,.45+.55*Math.sin(2*theta-.42)+.21*Math.sin(5*theta)):0
  }
  const pts=skin.attributes.position
  for(let i=0;i<pts.count;i++){
    const y=pts.getY(i)
    if(y>height*.7)pts.setY(i,y-(y/height-.7)/.3*broken(pts.getX(i),pts.getZ(i)))
  }
  // The flat lid covers the entire shared square landing support. The
  // ornamental fractured band is only outside that solid central top.
  const lidRadius=fragment?radius*.472:r
  const lid=new T.CircleGeometry(lidRadius,16).rotateX(-Math.PI*.5).translate(0,height,0)
  const skirt=fragment?new T.RingGeometry(lidRadius,r,16).rotateX(-Math.PI*.5):undefined
  if(skirt){
    const p=skirt.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      p.setY(i,height-(i<=16?0:broken(x,z)))
    }
    skirt.computeVertexNormals()
  }
  skin.computeVertexNormals()
  return skirt?[skin,lid,skirt]:[skin,lid]
}

function landmarkShade(t:LandmarkTower):Box[]{
  // Approximate the shaded exterior with tapering bands. Only the model
  // uses these depths; the walker uses the separate plinth from the site.
  const n=8
  return Array.from({length:n},(_,i)=>{
    const f=(i+.5)/n
    const radius=t.radius*(t.fragment?1-.15*f:1-.31*Math.sin(f*Math.PI*.81))
    return {x:t.x,z:t.z,y:t.base+t.height*f,w:radius*1.73,d:radius*1.73,h:t.height/n}
  })
}

// Soften only this apron's coverage channel, before the chart is uploaded.
// Local visual texture sampling changes neither grading nor collisions.
function brushApron(site:HallSite,paths:Facility['paving']){
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:o,z:p}=sunOrigin.value,step=sunStep.value
  for(let k=1;k<data.length;k+=2)data[k]=0
  const bounds=(a:number,b:number,h:number)=>[
    Math.max(0,Math.floor((a-b*.5-5.25-h)/step)),
    Math.min(n-1,Math.ceil((a+b*.5+5.25-h)/step))
  ]
  for(const r of paths){
    const [left,right]=bounds(r.x,r.w,o),[north,south]=bounds(r.z,r.d,p)
    for(let j=north;j<=south;j++)for(let i=left;i<=right;i++){
      const x=o+(i+.5)*step,z=p+(j+.5)*step
      const u=x+.94*Math.sin(.44*z+.125*x)+.32*Math.sin(1.48*x-.82*z)
      const v=z+1.06*Math.sin(.47*x-.189*z)+.37*Math.sin(1.13*z+.79*x)
      const a=Math.abs(u-r.x)-r.w*.5,b=Math.abs(v-r.z)-r.d*.5
      const rim=Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)
      const t=Math.max(0,Math.min(1,(3.3-rim)/4.55)),k=2*(j*n+i)+1
      data[k]=Math.max(data[k],Math.round(255*t*t*(3-2*t)))
    }
  }
}

export function myltaPowerSite(facility=exteriorMyltaPower()){
  const parts=facility.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  // The tower colliders are a coarse ground surrogate. Render and shade
  // both landmarks with their own tapering profiles instead.
  const shade=[...facility.buildings.flatMap(raisedShade),...facility.towers.flatMap(landmarkShade)]
  const site=surveySite(parts,facility.paving,facility.clearings,true,shade,0)
  brushApron(site,facility.paving)
  return site
}

function sheetMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture,roof:Box){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint,
      highRoof:{value:new T.Vector2(roof.x,roof.z)}},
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
      uniform vec2 highRoof;
      uniform vec3 fogTint;
      float seam(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.35,w+.34*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.08,.62,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 here=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 wall=vec2(abs(n.x)>abs(n.z)?here.y:here.x,height);
        vec2 uv=abs(n.y)>.6?here:wall;
        float grain=texture2D(stone,uv*.27).g;
        float patina=texture2D(grit,uv*vec2(.236,.067)).r;
        vec3 paint=tint*clamp(.60+1.8*grain+1.6*patina,.58,1.36);
        if(finish<.5){
          paint*=1.-.26*max(seam(uv.x*.47,.014),seam(uv.y*.54,.016));
          if(n.y<-.6)paint*=.60;
        }else if(finish<1.5){
          // Folded steel sheds broad highlights, with separate rows of
          // dull, faded panels. Filter ribs before they become subpixel.
          float rib=wall.x*3.12,fold=.5+.5*cos(rib*6.283185);
          paint*=.90+.22*smoothstep(.23,.78,fold)*(1.-smoothstep(.11,.54,fwidth(rib)));
          paint*=1.-.33*seam(wall.x*.42,.017)-.21*seam(wall.y*.57,.013);
          float bleed=smoothstep(.11,.26,patina+grain*.45)*(1.-smoothstep(.12,2.05,height+.61*grain));
          paint=mix(paint,vec3(.174,.126,.087),bleed*.65);
        }else if(finish<2.5){
          vec2 brick=wall*vec2(3.31,8.5);
          brick.x+=.5*mod(floor(brick.y),2.);
          float mortar=max(seam(brick.x,.067),seam(brick.y,.095));
          paint=mix(paint*(.91+.12*sin(floor(brick.x)*3.17+floor(brick.y)*1.69)),vec3(.35,.32,.27),mortar*.68);
          paint*=.62+.38*smoothstep(.07,.72,height+.92*patina);
        }else if(finish<3.5){
          vec2 shelter=world.xz-highRoof;
          paint*=1.-.31*seam(here.x*2.69,.074)-.19*seam(here.y*.62,.024);
          // Closed, weathered roof lights read as inset panes, not open holes
          // over a solid walker roof.
          vec2 f=vec2(abs(fract(shelter.x/5.67+.5)-.5)*5.67,abs(abs(shelter.y)-4.86));
          float panel=(1.-smoothstep(1.15,1.29,f.x))*(1.-smoothstep(.86,1.03,f.y))*(1.-smoothstep(8.98,9.15,abs(shelter.x)));
          float glazing=panel*(1.-smoothstep(1.,1.1,f.x))*(1.-smoothstep(.71,.81,f.y));
          float order=max(seam(shelter.x*1.21,.034),seam(shelter.y*1.33,.062));
          paint=mix(paint,vec3(.082,.096,.101),panel);
          paint=mix(paint,vec3(.177,.225,.239)*(.78+.62*grain),glazing*(1.-.63*order));
        }else if(finish<4.5){
          paint=mix(paint,vec3(.258,.119,.067),.45*smoothstep(.09,.25,patina+.62*grain));
        }else if(finish<5.5){
          if(n.y>.6)paint*=1.-.30*max(seam(here.x*2.6,.035),seam(here.y*.67,.027));
          if(n.y<-.6)paint*=.54;
        }else{
          float damp=(1.-smoothstep(.10,1.85,height+.65*patina))*.46;
          paint=mix(paint,vec3(.101,.11,.082),damp);
          paint*=.68+.32*smoothstep(.023,.22,patina+.44*grain);
          if(abs(n.y)<.92)paint*=1.-.34*seam(height*.56,.016);
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.215,.248,.271),vec3(.606,.633,.592),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.53*shade)+sun*vec3(1.23,1.08,.93)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function myltaPowerGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const {buildings,towers}=exteriorMyltaPower(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  const iron=0x515b61,warn=0xb7954e
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=0,tilt=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d,tilt)
    mark(mode,cube.index!.count)
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=buildings[i]
    if(!b){for(const w of model.walls)box(w,0xa09985);continue}
    level=b.base
    const hall=b.finish==='ribbed-cladding',s=b.roof
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,hall?0x858783:0x8d8d85)
        if(f===s&&b.pitch){
          const roof=hippedRoof(f,b.pitch)
          batch.part(roof,0x808b8b,f.x,f.y+f.h/2,f.z)
          mark(3,roof.attributes.position.count)
          roof.dispose()
        }
      }else box(f,f.kind==='floor'?0x8d9189:f.w>7&&f.d>7?0x9c9b8e:0xaba28e,f.kind==='floor'?5:0)
    }
    for(const w of model.walls){
      const face=Math.min(w.w,w.d)
      if(w.kind==='rail')box(w,w.h<.13&&w.y>(b.upper??b.base)+.57?warn:iron,4)
      else if(w.kind==='column')box(w,0x7e7e73,0)
      else if(w.kind==='partition'||face<.2)box(w,0x9e9c8f,0)
      else if(w.y>s.y)box(w,iron,4)
      else if(w.kind==='sill'&&face>.54)box(w,0x827263,0)
      else box(w,hall?0x899493:0xa66d55,hall?1:2)
    }
    for(const t of steps)box(t.y+t.h/2<=level+1e-5?{...t,y:t.y-.11,h:t.h+.22}:t,0x9b9a8b)
  }
  for(const t of towers){
    level=t.base
    for(const [i,part] of towerMesh(t).entries()){
      const tint=i===0?(t.fragment?0x8e9186:0xa9a89a):t.fragment?0x717971:0x858d81
      batch.part(part,tint,t.x,t.base,t.z)
      mark(6,part.index!.count)
      part.dispose()
    }
  }
  const shell=count
  for(const [i,{model}] of site.sections.entries()){
    const b=buildings[i]
    if(!b)continue
    const r=b.roof,hall=b.finish==='ribbed-cladding',trim=hall?0x59696f:0xa4a38f
    level=b.base
    box({...r,w:r.w+.089,d:r.d+.089,h:.128,y:r.y-.027},trim,4)
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.2)continue
      const across=q.w>q.d,span=Math.max(q.w,q.d),thick=Math.min(q.w,q.d),head=q.y-q.h/2
      const sill=model.walls.filter(w=>w.kind==='sill'&&w.x===q.x&&w.z===q.z&&w.y+w.h/2<head)
        .sort((a,b)=>b.y-a.y)[0]
      const foot=sill?sill.y+sill.h/2:b.upper!==undefined&&head-b.upper>=1.9&&head-b.upper<3?b.upper:level
      if(head-foot<.31||head-foot>5.9)continue
      function rim(u:number,y:number,w:number,h:number,d:number,color=trim){
        box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?w:d,d:across?d:w,y,h},color,4)
      }
      rim(0,head+.051,span+.187,.102,thick+.106)
      if(sill)rim(0,foot-.056,span+.23,.112,thick+.18,0xb6b2a1)
      for(const side of [-1,1])rim(side*(span/2+.049),(head+foot)/2,.098,head-foot,thick+.101)
    }
    if(!hall)continue
    // Offset trusses are only an overhead silhouette. Leave 2.35 m of
    // headroom above the walking catwalk and do not fill any opening.
    const high=r.y-r.h*.5-.15,low=Math.max(high-1.04,(b.upper??b.base)+2.35)
    if(high-low<.30)continue
    const half=r.d*.443
    function beam(x:number,y:number,z:number,Y:number,Z:number,size:number){
      box({x,y:(y+Y)*.5,z:(z+Z)*.5,w:.145,h:size,d:Math.hypot(Y-y,Z-z)},iron,4,Math.atan2(y-Y,Z-z))
    }
    for(const xPart of [-.38,-.13,.13,.38]){
      const x=r.x+r.w*xPart
      beam(x,low,r.z-half,low,r.z+half,.15)
      for(let j=0;j<5;j++){
        const a=r.z-half+2*half*j/5,c=a+2*half/5
        beam(x,j%2?high:low,a,j%2?low:high,c,.098)
      }
    }
  }
  const mesh=batch.mesh(sheetMaterial(site,light,stone,grit,buildings[0].roof))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
