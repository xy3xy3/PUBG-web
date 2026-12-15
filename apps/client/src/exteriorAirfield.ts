import * as T from 'three'
import {exteriorAirfield,type CampHallBox} from '@rift/game'
import {surveySite,hallShadow,type HallSite} from './exteriorHall.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

export function airfieldSite(site=exteriorAirfield()){
  const model={...site,walls:site.walls.flatMap(dockRail)}
  return surveySite([{model,finish:'plaster'}],site.paving,site.clearings,false,[],0)
}

function airfieldMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture,roofDeck:T.Vector4){
  const {apron,service}=exteriorAirfield()
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},fogTint:light.fogTint,
      density:light.density,apron:{value:new T.Vector3(apron.x,apron.level,apron.z)},
      pad:{value:new T.Vector2(apron.w/2,apron.d/2)},office:{value:service.level},
      roofDeck:{value:roofDeck}},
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
      uniform float density,office;
      uniform vec3 fogTint,apron;
      uniform vec2 pad;
      uniform vec4 roofDeck;
      float seams(vec2 p,float width){
        vec2 q=abs(.5-fract(p+.5));
        float pixel=length(fwidth(p));
        return (1.-smoothstep(.0,width+pixel*.4,min(q.x,q.y)))*(1.-smoothstep(.12,.58,pixel));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-apron.xz;
        vec2 uv=abs(n.y)>.6?at:vec2(at.x+at.y,world.y-office);
        float stoneValue=texture2D(stone,uv*.238).g;
        float grain=texture2D(grit,uv*.223).r;
        float wear=clamp(.48+grain*1.22+stoneValue*2.6,.53,1.24);
        vec3 paint=tint;
        if(finish<.5){
          // The paint belongs to the concrete slab itself. Never project a
          // second, slightly elevated plane onto the neighbouring grass.
          paint*=1.-.42*seams(uv/3.8,.009);
          if(n.y>.5&&abs(world.y-apron.y)<.015&&all(lessThan(abs(at),pad))){
            float line=abs(abs(at.y)-5.82);
            float marks=1.-smoothstep(.07,.096,line);
            float turn=1.-smoothstep(.062,.09,abs(at.y));
            turn*=1.-smoothstep(.42,.48,abs(fract(.3*at.x)-.5));
            marks=max(marks,turn);
            float wearLine=smoothstep(.02,.069,stoneValue+.05*grain);
            paint=mix(paint,vec3(.85,.59,.155),marks*wearLine);
          }
        }else if(finish<1.5){
          float t=world.y-office;
          if(t<1.07)paint=vec3(.07,.155,.148);
          if(abs(t-1.07)<.034||t<.12)paint=vec3(.025,.046,.048);
          paint*=.68+.32*smoothstep(0.,.49,t);
        }else if(finish<2.5){
          float rib=uv.x*4.35;
          float detail=1.-smoothstep(.08,.72,fwidth(rib));
          paint*=1.-.29*detail*smoothstep(.43,.88,cos(6.283*fract(rib)));
          float rust=smoothstep(.088,.132,stoneValue+grain*.105);
          paint=mix(paint,vec3(.28,.116,.051),rust*.46);
          if(n.y<-.75)paint*=.56;
        }else if(finish<3.5){
          paint*=1.-.44*seams(uv*vec2(.5,3.76),.054);
        }else if(finish<4.5){
          float band=(uv.x+uv.y)*2.1;
          float keep=1.-smoothstep(.11,.60,fwidth(band));
          paint*=mix(.57,.076+.924*smoothstep(-.1,.1,sin(band*6.283)),keep);
        }else if(finish>5.5){
          // Paint on the walkable surface itself; the separate stair landing
          // stays clean. Let the existing grit break up the dark runoff edge.
          vec2 p=world.xz-roofDeck.xy;
          vec2 rim=roofDeck.zw-abs(p);
          float stain=smoothstep(.064,.196,stoneValue+.57*grain);
          float damp=1.-smoothstep(.12,1.10,min(rim.x,rim.y)+.68*stain);
          vec2 slabs=(p+roofDeck.zw)*vec2(5.,4.)/(2.*roofDeck.zw);
          float joint=seams(slabs-.5,.006);
          paint=mix(paint*vec3(.72,.78,.80),paint*vec3(1.17,1.12,1.01),stain);
          paint*=1.-.38*joint;
          paint*=mix(vec3(1.),vec3(.46,.53,.48),damp);
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.205,.247,.273),vec3(.589,.611,.628),.5+.5*n.y);
        vec3 lit=paint*wear*(ambient*(1.-.52*shade)+sun*vec3(1.19,1.08,.924)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function airfieldGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const {service,hangar}=exteriorAirfield(),{walls,floors}=site.hall
  const roofDeck=new T.Vector4()
  const batch=new Batch(),surface:number[]=[],iron=0x344443,cream=0xd1cabc,ochre=0xeabd51
  const office=(b:Box)=>b.z>=service.z-service.d/2-.55
  const worktop=(b:CampHallBox)=>b.kind==='sill'&&Math.min(b.w,b.d)>.5
  const truss=(b:CampHallBox)=>b.kind==='lintel'&&b.d>hangar.d*.9
  function add(b:Box,color:number,finish=5,rx=0){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d,rx)
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  for(const b of floors){
    if(office(b)){
      const start=batch.vertexCount
      add(b,b.kind==='foundation'?0xaaa593:0x85847c,0)
      if(b.kind==='roof'){
        roofDeck.set(b.x,b.z,b.w/2,b.d/2)
        const normal=cube.attributes.normal
        for(let i=0;i<normal.count;i++)if(normal.getY(i)>.5)surface[start+i]=6
      }
    }else if(b.kind==='roof')add(b,0x859092,2)
    else add(b,0xa7a59a,0)
  }
  for(const b of walls){
    if(b.kind==='rail'||b.kind==='column')add(b,iron)
    else if(truss(b)){
      for(const s of [-1,1])add({...b,y:b.y+s*(b.h/2-.056),h:.112},iron)
    }else if(worktop(b))add(b,0x766452,3)
    else if(office(b))add(b,cream,1)
    else if(b.kind==='partition')add(b,0x90774e,3)
    else add(b,b.kind==='sill'?0x68736b:0xb5b8af,2)
  }
  for(const b of site.sections[0].steps)add(b,office(b)?0x868f8c:0x989793,0)
  const shell=batch.vertexCount/cube.attributes.position.count*cube.index!.count

  for(const b of walls){
    if(truss(b)){
      // Sloped ties stay within the existing beam's depth. Both chords
      // run all the way between the actual column heads, even in far LOD.
      const n=12,len=(b.d-.09)/n,rise=b.h-.142
      for(let i=0;i<n;i++)
        add({...b,z:b.z+(i-(n-1)/2)*len,w:.117,h:.075,d:Math.hypot(len,rise)},iron,5,
          (i%2?1:-1)*Math.atan2(rise,len))
      continue
    }
    if(worktop(b)||b.kind==='partition'&&!office(b)){
      for(const s of [-1,1])
        add({...b,x:b.x+s*b.w*.34,w:.083,h:b.h+.021,d:b.d+.028},iron)
      continue
    }
    if(b.kind==='column'){
      add({...b,y:b.y-b.h/2+.32,w:b.w+.055,d:b.d+.055,h:.64},ochre,4)
      continue
    }
    if(b.kind!=='sill'&&b.kind!=='lintel')continue
    const lintel=b.kind==='lintel',along=b.w>b.d
    const span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d)+.08
    const size=(u:number,v:number)=>along?{w:u,d:v}:{w:v,d:u}
    const hi=b.y-b.h/2
    const sill=walls.find(q=>q.kind==='sill'&&b.x===q.x&&b.z===q.z)
    const lo=(office(b)?service.level:hangar.level)+(sill?.h??0)
    add({...b,...size(span+.158,depth),y:lintel?hi+.05:b.y+b.h/2-.05,h:.10},iron)
    if(!lintel)continue
    for(const sign of [-1,1]){
      const off=sign*(span/2+.05)
      const post={x:b.x+(along?off:0),z:b.z+(along?0:off),...size(.10,depth)}
      add({...post,y:(lo+hi)/2,h:hi-lo},iron)
      if(!sill&&!office(b))add({...post,...size(.135,depth+.044),y:lo+.51,h:1.02},ochre,4)
    }
    if(span>7){
      add({...b,...size(span+.34,depth+.20),y:hi+.32,h:.42},iron)
      for(let i=0;i<5;i++)add({...b,...size(span-.14,depth+.25),y:hi+.193+i*.066,h:.028},0x929d9c)
    }
  }
  for(const b of site.sections[0].steps){
    if(b.h>.1)add({...b,h:.046,y:b.y+b.h/2-.037,w:b.w+.01,d:b.d+.01},0xd7ad52)
  }
  const mesh=batch.mesh(airfieldMaterial(site,light,stone,grit,roofDeck))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
