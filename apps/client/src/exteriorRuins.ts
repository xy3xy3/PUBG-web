import * as T from 'three'
import {exteriorRuins,type CampHallBox} from '@rift/game'
import {hallBounds,hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube,random} from './scene/geometry.js'

type Block=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

// The court is entirely paved by the walker's foundation. It needs a local
// sun chart for the broken roof, but no extra sampler on the island terrain.
export function ruinsSite(model=exteriorRuins()){
  return surveySite([{model,finish:'plaster'}],[],[hallBounds(model)])
}

function stoneMaterial(site:HallSite,light:Sun,stone:T.Texture,lichen:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},lichen:{value:lichen},density:light.density,
      fogTint:light.fogTint,grade:{value:site.grade},rise:{value:site.rise}},
    vertexShader:`
      attribute float surface;
      varying float finish;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying float finish;
      uniform sampler2D stone,lichen;
      uniform float density,grade,rise;
      uniform vec3 fogTint;
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float level=world.y-grade;
        bool flatFace=abs(n.y)>.5;
        vec2 uv=flatFace?at:vec2(at.x+at.y,level);
        // Both sources are already resident. Sample at different scales so
        // that broad damp streaks don't follow individual ashlar joints.
        float rock=texture2D(stone,uv*.28).g-.071;
        float stain=texture2D(lichen,uv*vec2(.071,.046)+world.y*.003).r-.163;
        float shade=inShade(world,n);
        vec3 paint=tint;
        if(finish<.5){
          vec2 p=uv*(flatFace?vec2(.90,1.39):vec2(.81,2.49));
          float pixel=length(fwidth(p));
          float fade=1.-smoothstep(.06,.38,pixel);
          p+=rock*.22;
          p.x+=.5*mod(floor(p.y),2.);
          vec2 cell=floor(p);
          float iron=fract(52.982*fract(dot(cell,vec2(.0671,.00584))));
          vec2 edge=abs(fract(p+.5)-.5);
          float gap=min(edge.x,edge.y);
          float joint=(1.-smoothstep(.006,.032+.44*pixel,gap))*min(1.,.045/max(.001,pixel));
          float lip=1.-smoothstep(.026,.074,gap);
          float damp=1.-smoothstep(.01,.71,min(abs(level),abs(level-rise)));
          if(flatFace)damp=.12;
          float moss=smoothstep(.031,.10,stain+rock*.44+.029*damp+.016*shade+.022*lip);
          paint*=mix(vec3(.78,.81,.83),vec3(1.24,1.08,.97),iron);
          paint*=clamp(.99+rock*8.8+stain*1.8,.48,1.42);
          paint=mix(paint,paint*vec3(.39,.62,.29),moss);
          paint*=1.-.34*damp;
          paint*=1.+fade*(.12*lip-.72*joint);
        }
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.36,.33,.29),vec3(.56,.625,.675),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.39*shade)+sun*vec3(1.15,1.05,.91)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

// A small folded, two-sided leaf. Opaque geometry keeps it in the stone
// batch, so the trailing growth needs neither alpha sorting nor an atlas.
function leaf(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.35,-.28,.06,0,-.46,.24,.35,-.28,.06,0,-1,.06],3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(10),2))
  const front=[0,1,2,2,1,4,2,4,3,0,2,3]
  g.setIndex(front)
  g.computeVertexNormals()
  g.setIndex(front.concat(front.slice().reverse()))
  return g
}

export function ruinsGeometry(site:HallSite,light:Sun,stone:T.Texture,lichen=stone){
  const batch=new Batch(),surface:number[]=[],rng=random(261)
  function mark(finish:number){
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  function add(b:Block,color:number){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(0)
  }
  const {walls,floors}=site.hall
  for(const b of floors)add(b,b.kind==='foundation'?0xa69982:b.kind==='roof'?0x807d67:0x9c957f)
  for(const b of walls){
    const palette=b.kind==='wall'?[0x86735f,0x927860,0x877e6c]:[0x948977,0x8d8573,0x817c6b]
    add(b,palette[Math.floor(rng()*palette.length)])
  }
  for(const b of site.sections[0].steps)add(b,0xa39a83)
  const shell=batch.vertexCount/cube.attributes.position.count*cube.index!.count

  // Worn mouldings stay within the height of their source blocks. Never
  // fill a missing span or cover up the cut in the southern canopy.
  const foliage=leaf()
  for(const b of walls){
    const top=b.y+b.h*.5
    if(b.kind==='column'){
      for(const side of [-1,1]){
        add({...b,y:b.y+side*(b.h/2-.078),h:.15,w:b.w+.135,d:b.d+.135},0x756955)
        add({...b,y:b.y+side*(b.h/2-.19),h:.048,w:b.w+.058,d:b.d+.058},0xa4967f)
      }
    }
    if(b.kind!=='lintel'&&b.kind!=='wall')continue
    const east=b.w>b.d,length=Math.max(b.w,b.d)
    if(length<2)continue
    add({...b,y:top-.104,h:.115,w:b.w+(east?0:.088),d:b.d+(east?.088:0)},0x9d8d72)
    const count=Math.floor(length*.29*rng()+.8)
    for(let i=0;i<count;i++){
      const dist=(rng()-.5)*(length-.36),side=rng()>.5?1:-1
      const x=b.x+(east?dist:side*(b.w*.5+.046)),z=b.z+(east?side*(b.d*.5+.046):dist)
      const angle=east?(side===1?0:Math.PI):side*Math.PI*.5
      const n=3+Math.floor(rng()*6)
      for(let j=0;j<n;j++){
        const size=.16+.13*rng(),off=(j%2?1:-1)*(.035+.072*rng())
        batch.part(foliage,j%2?0x597037:0x40542b,x+(east?off:0),top-j*.093,z+(east?0:off),
          size,size*1.12,size,-.31,angle+.48*rng()-.24,off*5)
        mark(1)
      }
    }
  }
  foliage.dispose()
  const mesh=batch.mesh(stoneMaterial(site,light,stone,lichen))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
