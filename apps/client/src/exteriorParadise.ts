import * as T from 'three'
import {exteriorParadise,exteriorParadiseRoofShape,type CampHallBox} from '@rift/game'
import {hallBounds,hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,random,taper} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

const planter=(b:CampHallBox)=>b.kind==='sill'&&Math.min(b.w,b.d)>.8
const palmHeight=(b:Box)=>Math.min(b.w,b.d)>2?3.97+.89*Math.sin(b.x*3.14+b.z):.48
// Thin opaque samples suffice for dappled tree shadows at atlas resolution.
// They do not introduce extra terrain draws, lights or walker obstacles.
function palmShade(b:Box){
  const h=palmHeight(b),y=b.y+b.h/2
  const samples:Box[]=[{x:b.x,y:y+h/2,z:b.z,w:.22,d:.22,h}]
  for(let i=0;i<13;i++){
    const theta=i*2.4
    for(let j=0;j<6;j++){
      const t=j/6,r=t*Math.min(h*.65,2.45)
      const width=.19+.35*Math.sin(t*Math.PI)
      samples.push({x:b.x+r*Math.sin(theta),z:b.z+r*Math.cos(theta),w:width,d:width,
        y:y+h+r*(1.08-1.24*t+i/13-.43),h:.12})
    }
  }
  return samples
}

/** The gallery, openings and treads are the walker's solids. Keep this
 * independent from the river houses and from the match map. */
export function paradiseSite(model=exteriorParadise()){
  const footprint=hallBounds(model)
  const court=model.floors.find(b=>b.kind==='foundation')!
  const paving=[court,...model.stairs.filter(b=>b.high<=model.base)]
  return surveySite([{model,finish:'timber'}],paving,[footprint],false,model.walls.filter(planter).flatMap(palmShade))
}

// A four-plane terracotta cap on top of a closed, inaccessible ceiling.
// The long slope follows the longer side of each individual pavilion.
function hip(b:Box){
  const w=b.w/2,d=b.d/2
  const {h,a,c}=exteriorParadiseRoofShape(b)
  const n=[-w,0,-d],e=[w,0,-d],s=[w,0,d],l=[-w,0,d]
  const p=[-a,h,-c],q=[a,h,c]
  const faces=w>=d?[n,p,q,n,q,e,e,q,s,s,q,p,s,p,l,l,p,n]:
    [n,p,e,e,p,q,e,q,s,s,q,l,l,q,p,l,p,n]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(faces.flat(),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(faces.flatMap(v=>[0,h-v[1]]),2))
  g.computeVertexNormals()
  return g
}

// A curved blade with its own folded centre vein. It needs a reverse face
// when viewed underneath, not a double-sided material on the whole district.
function frond(segments:number){
  const points:number[]=[],uv:number[]=[],index:number[]=[]
  for(let i=0;i<=segments;i++){
    const t=i/segments,width=.013+.18*Math.sin(Math.PI*t)
    for(const side of [-1,0,1]){
      points.push(side*width,t*(1.06-1.24*t)-Math.abs(side)*width*.44,t)
      uv.push(side,t)
    }
    if(i)for(let side=0;side<2;side++){
      const a=3*(i-1)+side
      index.push(a,a+3,a+1,a+1,a+3,a+4)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  g.setIndex(index.concat(index.slice().reverse()))
  return g
}

function resortMaterial(site:HallSite,light:Sun,plaster:T.Texture,wood:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,plaster:{value:plaster},wood:{value:wood},density:light.density,
      fogTint:light.fogTint,grade:{value:site.grade},rise:{value:site.rise}},
    vertexShader:`
      attribute float surface;
      varying vec3 world,face,tint;
      varying vec2 blade;
      varying float finish;
      void main(){
        world=position;face=normal;tint=color;blade=uv;finish=surface;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying vec2 blade;
      varying float finish;
      uniform sampler2D plaster,wood;
      uniform float density,grade,rise;
      uniform vec3 fogTint;
      float seams(vec2 p){
        vec2 side=abs(fract(p+.5)-.5);
        return (1.-smoothstep(.005,.018,min(side.x,side.y)))*(1.-smoothstep(.045,.42,length(fwidth(p))));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 floorP=world.xz-courtyard.xy;
        vec2 wallP=vec2(world.x+world.z,world.y-grade);
        vec2 p=abs(n.y)>.5?floorP:wallP;
        float grit=texture2D(plaster,p*.31).g-.205;
        float stain=texture2D(plaster,p*.066).r-.23;
        vec3 paint=tint*clamp(.99+grit*1.44+stain,.49,1.36);
        if(finish<.5){
          // Cut stone laid in staggered courses.
          vec2 rows=p*vec2(.94,2.72);
          float fade=1.-smoothstep(.08,.44,fwidth(rows.y));
          rows.x+=.5*mod(floor(rows.y),2.);
          paint*=1.-.38*seams(rows)*fade;
        }else if(finish<1.5){
          vec2 boards=p*vec2(.23,.48);
          float grain=texture2D(wood,boards).g;
          paint*=clamp(.70+grain*2.08,.60,1.44);
          if(abs(n.y)>.5)paint*=1.-.33*seams(p*vec2(.36,3.9));
        }else if(finish<2.5){
          if(n.y>.5){
            // Pale inlaid stone framed in burnt clay, with small diamonds
            // at the corners. Fade subpixel ornament before the seams.
            vec2 tile=p/.75;
            vec2 f=abs(fract(tile*.25+.5)-.5)*4.;
            float edge=min(f.x,f.y);
            float aa=clamp(.68*length(fwidth(tile)),.009,.11);
            float rim=1.-smoothstep(.132-aa,.132+aa,edge);
            float buff=(1.-smoothstep(.009,.024+aa,abs(edge-.091)))*min(1.,.018/aa);
            float diamond=1.-smoothstep(.218-aa,.218+aa,f.x+f.y);
            vec3 border=mix(vec3(.30,.123,.072),vec3(.92,.70,.36),max(buff,diamond));
            float scale=1.-smoothstep(.04,.30,length(fwidth(tile)));
            paint*=mix(vec3(1.),border,scale*rim);
            paint*=1.-.34*seams(tile);
          }
        }else if(finish<3.5){
          // Longitudinal half rounds and short, overlapping rows follow
          // the orientation of the actual tilted roof planes.
          vec2 uv=vec2(abs(n.x)>.01?floorP.y:floorP.x,world.y)*vec2(4.4,5.);
          float curl=.5+.5*cos(uv.x*6.2831853);
          float shade=.88+.19*curl-.26*(1.-smoothstep(.02,.16,fract(uv.y)));
          paint*=mix(1.,shade,1.-smoothstep(.13,.72,length(fwidth(uv))));
          // The ridge is painted, not an extra box above the landing surface.
          paint*=.65+.35*smoothstep(.05,.10,blade.y);
        }else if(finish<4.5){
          float level=mod(wallP.y+.004,rise);
          float foot=1.-smoothstep(.50,.53,level+grit*.12);
          paint*=mix(vec3(1.),vec3(.42,.30,.24),foot);
          paint*=.72+.28*smoothstep(.0,.60,level);
        }else if(finish<5.5){
          float vein=fract(blade.y*19.-abs(blade.x)*.88);
          float visible=1.-smoothstep(.01,.065,fwidth(blade.y));
          if(vein<abs(blade.x)*.34*visible)discard;
          paint*=.58+.64*blade.y+.28*vein*visible;
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.31,.254,.216),vec3(.56,.625,.675),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.40*shade)+sun*vec3(1.13,1.04,.89)*(1.-shade));
        if(finish>5.5)lit=vec3(1.,.78,.50);
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

/** One indexed draw. The far prefix keeps the actual entrances, roof
 * silhouette and garden. Omit small joinery, lamps and low plants at range. */
export function paradiseGeometry(site:HallSite,light:Sun,plaster:T.Texture,wood=plaster){
  const batch=new Batch(),surface:number[]=[],rng=random(9188)
  let count=0
  function mark(finish:number,indices:number){
    count+=indices
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  function box(b:Box,tint:number,finish=0){
    batch.box(tint,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(finish,36)
  }
  const {walls,floors}=site.hall,steps=site.sections[0].steps
  const palm=frond(4),fern=frond(2),bulb=new T.SphereGeometry(.5,6,4)
  function foliage(x:number,y:number,z:number,length:number,leaves:number){
    const leaf=length>1.5?palm:fern
    for(let i=0;i<leaves;i++){
      const scale=length*(.58+rng()*.53)
      const tilt=.36-i/leaves*1.31
      batch.part(leaf,[0x385a36,0x526e35,0x4e6937,0x425d34][i%4],x,y,z,
        scale,scale,scale,tilt,i*2.4+rng()*.28,rng()*.65-.3)
      mark(5,leaf.index!.count)
    }
  }
  for(const b of floors){
    if(b.kind==='foundation')box(b,0xb7a788,2)
    else if(b.kind==='floor')box(b,0x997354,1)
    else if(b.kind==='roof'){
      box(b,0x68412b,1)
      const g=hip(b)
      batch.part(g,0x944431,b.x,b.y+b.h/2,b.z)
      mark(3,g.attributes.position.count)
      g.dispose()
    }
  }
  for(const b of walls){
    if(planter(b)){
      box(b,0x907c62)
      const tall=Math.min(b.w,b.d)>2
      const y=b.y+b.h/2,h=palmHeight(b)
      batch.part(taper,0x796249,b.x,y+h/2,b.z,.32,h,.32,0,rng())
      mark(1,taper.index!.count)
      foliage(b.x,y+h,b.z,tall?2.64:1.14,14)
    }else if(b.kind==='rail'){
      // Keep the rail's full blocking outline, with open slats below the cap.
      const across=b.w>b.d,length=across?b.w:b.d
      const n=Math.ceil(length/.61)
      for(const sign of [-1,1])box({...b,y:b.y+sign*(b.h/2-.07),h:.14},0x63432e,1)
      for(let i=0;i<n;i++){
        const offset=((i+.5)/n-.5)*length
        box({x:b.x+(across?offset:0),z:b.z+(across?0:offset),y:b.y,
          w:across?.10:b.w*.72,h:b.h-.28,d:across?b.d*.72:.10},0x865736,1)
      }
    }else if(b.kind==='column'||b.kind==='lintel')box(b,0x744528,1)
    else box(b,b.kind==='partition'?0xb59a72:0xd2c29d,4)
  }
  for(const step of steps){
    const timber=step.y+step.h/2>site.grade
    box(step,timber?0x936b48:0xb6a88e,timber?1:0)
  }
  const shell=count
  for(const b of walls){
    const top=b.y+b.h/2,bottom=b.y-b.h/2
    if(b.kind==='column'){
      // Layered stone plinth, timber capital and a thin brass collar.
      for(const [offset,height,lip,tint] of [[.23,.46,.10,0x756851],[.49,.10,.15,0xa89268],
        [.57,.06,.035,0xb8914b],[b.h-.15,.30,.13,0x59321f]]){
        box({...b,y:bottom+offset,w:b.w+lip,d:b.d+lip,h:height},tint)
      }
    }
    if(planter(b)){
      box({...b,y:top-.05,h:.13,w:b.w+.1,d:b.d+.1},0xc4a376)
      box({...b,y:top+.018,h:.025,w:b.w-.19,d:b.d-.19},0x635a32)
      for(let i=0;i<3;i++){
        const angle=2.4*i+.3
        foliage(b.x+Math.cos(angle)*b.w*.27,top,b.z+Math.sin(angle)*b.d*.27,.80,6)
      }
    }else if(b.kind==='sill'){
      const x=b.w>b.d
      box({...b,y:top-.044,h:.092,w:b.w+(x?0:.08),d:b.d+(x?.08:0)},0x684329,1)
    }else if(b.kind==='lintel'){
      const across=b.w>b.d,length=across?b.w:b.d
      box({...b,y:bottom+.064,h:.128,w:b.w+(across?0:.09),d:b.d+(across?.09:0)},0x55341e,1)
      if(b.h<.5){
        // Only along the elevated canopy beams, never in door openings.
        const n=Math.ceil(length/8)
        for(let i=0;i<n;i++){
          const offset=((i+.5)/n-.5)*length
          const x=b.x+(across?offset:0),z=b.z+(across?0:offset)
          if(walls.some(p=>p.kind==='column'&&Math.abs(p.x-x)<.56&&Math.abs(p.z-z)<.56))continue
          box({x,z,y:bottom-.102,w:.048,h:.21,d:.048},0x583c28)
          batch.part(bulb,0xffe9b8,x,bottom-.315,z,.30,.34,.30)
          mark(6,bulb.index!.count)
        }
      }
    }
  }
  palm.dispose();fern.dispose();bulb.dispose()
  const mesh=batch.mesh(resortMaterial(site,light,plaster,wood))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
