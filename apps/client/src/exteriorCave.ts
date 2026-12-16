import * as T from 'three'
import {exteriorCave,exteriorHeight,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube,random} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>,clock?:T.IUniform<number>}

function timber(b:CampHallBox):CampHallBox[]{
  if(b.kind!=='rail')return [b]
  const count=Math.ceil(b.w/2.1)
  const cap={...b,y:b.y+b.h/2-.058,h:.116}
  const rails=[cap,{...b,h:.07}]
  for(let i=0;i<=count;i++)rails.push({...b,x:b.x+(i/count-.5)*(b.w-.14),w:.13,d:.12})
  return rails
}

export function caveSite(model=exteriorCave()){
  const cave={...model,walls:model.walls.flatMap(timber)}
  return surveySite([{model:cave,finish:'timber'}],model.clearings,model.clearings)
}

function rockMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,
      fogTint:light.fogTint,clock:light.clock??{value:0}},
    vertexShader:`
      attribute float surface;
      varying float finish,depth;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;depth=uv.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying float finish,depth;
      uniform sampler2D stone,grit;
      uniform float density,clock;
      uniform vec3 fogTint;
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world,view=normalize(delta);
        vec2 at=world.xz-courtyard.xy;
        vec2 uv=abs(n.y)>.62?at:vec2(at.x+at.y,world.y);
        float shade=inShade(world,n);
        vec3 paint=tint;
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.22,.232,.217),vec3(.56,.63,.69),.5+.5*n.y);
        vec3 light=ambient*(1.-.42*shade)+sun*vec3(1.2,1.055,.91)*(1.-shade);
        if(finish<.5){
          float gritValue=texture2D(grit,uv*.23).r;
          float rock=texture2D(stone,uv*vec2(.135,.24)).g;
          float strata=world.y*1.74+at.x*.13-at.y*.065+sin(at.x*.63+at.y*.3)*.31+rock*2.13;
          float ledge=1.-smoothstep(.0,.16,fract(strata));
          float wet=1.-smoothstep(9.08,9.70,world.y+gritValue*.45);
          paint*=clamp(.12+rock*7.85+gritValue*1.4,.42,1.39);
          paint*=1.-.33*ledge-.42*wet;
          float algae=smoothstep(.086,.149,rock+gritValue*.071);
          paint=mix(paint,paint*vec3(.43,.74,.38),algae*(.6+.4*n.y));
        }else if(finish<1.5){
          float board=uv.x*4.24;
          float seam=1.-smoothstep(.008,.061,abs(fract(board+.5)-.5));
          float grain=texture2D(grit,uv*vec2(1.44,.105)).r;
          paint*=clamp(.50+grain*1.9+.14*cos(floor(board)*4.15),.39,1.26);
          paint*=1.-.69*seam*(1.-smoothstep(.07,.36,fwidth(board)));
        }else if(finish<2.5){
          if(depth<=0.)discard;
          float wave=.023*(1.-smoothstep(.08,.85,length(fwidth(at))));
          float a=at.x*3.6+at.y*2.72+clock*.85;
          float b=at.x*1.8-at.y*3.21-clock*.73;
          vec3 ripple=normalize(vec3(wave*sin(a),1.,wave*cos(b)));
          vec3 ray=reflect(-view,ripple);
          float spec=pow(max(0.,dot(ray,normalize(vec3(-.74,1.,-.47)))),151.);
          float glint=.05+.46*pow(1.-max(0.,dot(view,ripple)),3.7);
          paint=mix(vec3(.18,.21,.126),vec3(.014,.124,.115),smoothstep(.01,1.31,depth));
          paint=mix(paint,vec3(.57,.77,.88),glint*(1.-.71*shade));
          paint+=spec*vec3(.79,.75,.63)*(1.-shade);
        }
        vec3 lit=paint*light;
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

// Fracture the sides and undersides. Keep the upper walking planes and
// their outer boundary exact so a flight landing agrees with the walker.
function rock(b:Box){
  const count=(d:number)=>Math.max(2,Math.ceil(d/2.05))
  const g=new T.BoxGeometry(b.w,b.h,b.d,count(b.w),3,count(b.d))
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y>b.h/2-.001)continue
    const k=Math.sin((x+b.x)*17.37+(z+b.z)*48.17+y*97.15)
    const amount=Math.min(.17,.12*Math.min(b.w,b.d))
    p.setXYZ(i,x+2*x/b.w*amount*k,y+.081*k,z+2*z/b.d*amount*Math.cos(7*k))
  }
  const flat=g.toNonIndexed()
  g.dispose()
  flat.computeVertexNormals()
  return flat
}

// Tint the exposed lip once when baking the batch. The existing rock
// shader still supplies the grain, wet edge, algae and directional shade.
function tintRim(g:T.BufferGeometry,caps:[number,number][],sky:ReturnType<typeof exteriorCave>['skylight']){
  const {position:p,normal:n,color:c}=g.attributes
  const chalk=new T.Color(0xb7b39f),olive=new T.Color(0x90905f),crag=new T.Color(0x595749)
  const pigment=new T.Color(),base=new T.Color()
  for(const [begin,end] of caps)for(let i=begin;i<end;i++){
    const x=p.getX(i)-sky.x,z=p.getZ(i)-sky.z
    const distance=Math.hypot(Math.max(0,Math.abs(x)-sky.w/2),Math.max(0,Math.abs(z)-sky.d/2))
    const rim=1-T.MathUtils.smoothstep(distance,.5,4.5)
    if(!rim)continue
    base.setRGB(c.getX(i),c.getY(i),c.getZ(i))
    if(n.getY(i)>.98){
      const patch=.5+.5*Math.sin(.66*x+.29*z)*Math.cos(.48*z-.32*x)
      base.lerp(pigment.copy(chalk).lerp(olive,patch),rim)
    }else{
      // Leave outer faces and the underside of the passage alone.
      const facing=-(x*n.getX(i)+z*n.getZ(i))/Math.max(1,Math.hypot(x,z))
      if(Math.abs(n.getY(i))>.6||facing<=.45)continue
      base.lerp(crag,rim*T.MathUtils.smoothstep(facing,.45,.9))
    }
    c.setXYZ(i,base.r,base.g,base.b)
  }
}

export function caveGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const meshParts=new Batch(),surface:number[]=[],rng=random(2331)
  const caps:[number,number][]=[]
  let indices=0
  function part(g:T.BufferGeometry,b:Box,tint:number,kind:number){
    meshParts.part(g,tint,b.x,b.y,b.z,b.w,b.h,b.d)
    indices+=g.index?.count??g.attributes.position.count
    while(surface.length<meshParts.vertexCount)surface.push(kind)
  }
  function block(b:CampHallBox,tint:number){
    const chunk=rock(b),begin=meshParts.vertexCount
    part(chunk,{...b,w:1,h:1,d:1},tint,0)
    if(b.kind==='roof')caps.push([begin,meshParts.vertexCount])
    chunk.dispose()
  }
  const {walls,floors}=site.hall,{pool,skylight}=exteriorCave()
  for(const b of floors){
    if(b.kind==='floor')part(cube,b,0x926846,1)
    else block(b,b.h<.6?0x72705b:0x897e6a)
  }
  for(const b of walls){
    if(b.kind==='rail'||b.kind==='column'&&b.w<.5)part(cube,b,0x674833,1)
    else block(b,b.kind==='wall'?0x8f887b:0x756d62)
  }
  for(const b of site.sections[0].steps){
    const wood=b.y+b.h/2>site.grade-.85
    part(cube,b,wood?0x956d48:0x887968,wood?1:0)
  }
  // Depth at each sample clips the water to the same interior basin as
  // the walker. Render it in the opaque batch, not a full-island sea pass.
  const water=new T.PlaneGeometry(pool.w,pool.d,32,28).rotateX(-Math.PI/2)
  const p=water.attributes.position
  for(let i=0;i<p.count;i++)water.attributes.uv.setX(i,
    pool.level-exteriorHeight('sanhok',pool.x+p.getX(i),pool.z+p.getZ(i)))
  part(water,{...pool,y:pool.level,w:1,h:1,d:1},0xffffff,2)
  water.dispose()
  const shell=indices
  const chip=new T.DodecahedronGeometry(.5)
  for(const b of floors){
    if(b.kind!=='roof'||b.h<.6||b.w<1.7||b.d<1.7)continue
    const low=b.y-b.h/2
    for(let i=0;i<b.w*b.d*.21;i++){
      const x=b.x+(rng()-.5)*(b.w-1.52),z=b.z+(rng()-.5)*(b.d-1.48)
      const y=exteriorHeight('sanhok',x,z)
      const length=Math.min(.15+rng()*.87,(low-y-2.15)*1.9)
      if(length<.1)continue
      part(chip,{x,y:low+.035,z,w:.48+1.17*rng(),h:length,d:.57+1.12*rng()},0x837b6e,0)
    }
  }
  chip.dispose()
  const mesh=meshParts.mesh(rockMaterial(site,light,stone,grit))
  tintRim(mesh.geometry,caps,skylight)
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
