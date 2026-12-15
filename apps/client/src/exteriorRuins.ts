import * as T from 'three'
import {exteriorHeight,exteriorRuinsLayout,exteriorRuinsParts,exteriorRuinsReliefTop,
  type RuinsPart,type RuinsRelief,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube,random} from './scene/geometry.js'

type Point=Readonly<{x:number;z:number}>
type Block=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Surface=ReturnType<typeof exteriorRuinsLayout>['pavingPolygons'][number]
type RuinsArt=HallSite&{ruinsParts:readonly RuinsPart[]}

const envelope=(p:readonly Point[])=>{
  const l=Math.min(...p.map(v=>v.x)),r=Math.max(...p.map(v=>v.x))
  const n=Math.min(...p.map(v=>v.z)),s=Math.max(...p.map(v=>v.z))
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}
function signedEdge(p:readonly Point[],x:number,z:number){
  let near=Infinity,inside=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[j],b=p[i],dx=b.x-a.x,dz=b.z-a.z,r=dx*dx+dz*dz
    if(!r)continue
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/r))
    near=Math.min(near,(x-a.x-dx*t)**2+(z-a.z-dz*t)**2)
    if((a.z>z)!==(b.z>z)&&x<a.x+dx*(z-a.z)/dz)inside=!inside
  }
  return Math.sqrt(near)*(inside?-1:1)
}
function paint(site:HallSite,surfaces:readonly Surface[]){
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,s=sunStep.value
  for(let i=1;i<data.length;i+=2)data[i]=0
  for(const q of surfaces){
    const b=envelope(q.outline),earth=q.tone==='earth',rim=earth?2.1:1.33
    const lo=Math.max(0,Math.floor((b.x-b.w*.5-rim-1-ox)/s)),hi=Math.min(n-1,Math.ceil((b.x+b.w*.5+rim+1-ox)/s))
    const a=Math.max(0,Math.floor((b.z-b.d*.5-rim-1-oz)/s)),d=Math.min(n-1,Math.ceil((b.z+b.d*.5+rim+1-oz)/s))
    const ink=earth?114:232
    for(let j=a;j<=d;j++)for(let i=lo;i<=hi;i++){
      const x=ox+(i+.5)*s,z=oz+(j+.5)*s
      const X=x+.46*Math.sin(z*.31+x*.43)+.18*Math.sin(z*1.57-x*.24)
      const Z=z+.51*Math.sin(z*.48-x*.40)+.17*Math.sin(x*1.29+z*.29)
      const t=Math.max(0,Math.min(1,.52-signedEdge(q.outline,X,Z)/rim))
      const k=2*(j*n+i)+1
      data[k]=Math.round(data[k]+(ink-data[k])*t*t*(3-2*t))
    }
  }
}
function reliefShade({box:b,rise,profile}:RuinsRelief):Block[]{
  // Layer samples only contribute to the existing sun texture, not to
  // the solid silhouette. The renderer samples the continuous surface.
  const out:Block[]=[],n=9,y=b.y+b.h*.5
  for(let i=0;i<n;i++){
    const t=(i+.52)/n,r=Math.sqrt(1-t*t),q=y+t*rise
    if(profile==='dome'){
      for(let j=0;j<9;j++){
        const u=((j+.5)/9*2-1)*r,w=Math.sqrt(Math.max(0,r*r-u*u))*b.w
        out.push({x:b.x,z:b.z+u*b.d*.5,y:q,w,d:b.d*r/9,h:rise/n})
      }
    }else out.push({x:b.x,z:b.z,y:q,w:b.w*(profile==='barrel-x'?1:r),d:b.d*(profile==='barrel-z'?1:r),h:rise/n})
  }
  return out
}

export function ruinsSite():RuinsArt{
  const parts=exteriorRuinsParts(),layout=exteriorRuinsLayout(),marks=layout.pavingPolygons
  const paintBounds=marks.map(q=>envelope(q.outline))
  const shade=parts.flatMap(p=>p.reliefs.flatMap(reliefShade))
  const sections=parts.map(model=>({model,finish:'plaster' as const}))
  const cleared=parts.map(p=>p.bounds)
  const grades=[...cleared,...paintBounds].flatMap(b=>[-.5,0,.5].flatMap(u=>[-.5,0,.5].map(v=>
    exteriorHeight('sanhok',b.x+u*(b.w+9),b.z+v*(b.d+9)))))
  const site=surveySite(sections,paintBounds,cleared,false,shade,Math.min(...grades)-.25)
  const {x,z,w,d}=layout.bounds
  site.uniforms.courtyard.value.set(x,z,w*.5,d*.5)
  paint(site,marks)
  return {...site,bounds:layout.bounds,ruinsParts:parts}
}

export const ruinsGroundTint=`
  if(pad>.004){
    float realRoad=1.-smoothstep(.13,.42,road);
    float crumb=texture2D(grit,xz*.046+vec2(.22,.54)).r;
    float loose=smoothstep(.063,.25,.47*grain.r+.59*crumb+.32*rock.r);
    float dirtLine=smoothstep(.032,.423,pad);
    float ashlar=smoothstep(.49,.86,pad);
    float invaded=smoothstep(.115,.277,.84*grass.g+.36*crumb+.44*cover.g);
    vec3 washed=mix(vec3(.132,.064,.041),vec3(.280,.131,.066),loose);
    vec3 stoneFoot=mix(vec3(.085,.102,.083),vec3(.183,.180,.146),loose);
    stoneFoot=mix(stoneFoot,stoneFoot*vec3(.58,.78,.55),.38*invaded);
    vec2 p=xz*vec2(.52,.80);
    p.x+=.44*mod(floor(p.y),2.);
    vec2 seamDist=abs(fract(p+.5)-.5);
    float stoneEdge=(1.-smoothstep(.012,.029,min(seamDist.x,seamDist.y)))
      *(1.-smoothstep(.051,.40,length(fwidth(p))));
    stoneFoot*=1.-.27*stoneEdge;
    lit=mix(lit,mix(washed,stoneFoot,ashlar)*(.84+.16*max(.0,n.y)),dirtLine*realRoad*(.92-.49*invaded));
  }
`

// Exact shared height at every sampled vertex. The base box itself is
// drawn by the solid model. Curvature encloses only the volume above it.
export function ruinsReliefMesh({box:b,profile,rise}:RuinsRelief){
  const pos:number[]=[],normals:number[]=[],uv:number[]=[],idx:number[]=[]
  const y0=b.y+b.h*.5
  function vertex(x:number,z:number,nx:number,ny:number,nz:number,y=exteriorRuinsReliefTop(b,x,z)!){
    const i=pos.length/3,n=Math.hypot(nx,ny,nz)||1
    pos.push(x,y,z);normals.push(nx/n,ny/n,nz/n);uv.push((x-b.x)/b.w,(z-b.z)/b.d)
    return i
  }
  function tri(a:number,c:number,d:number,nx:number,ny:number,nz:number){
    const i=a*3,j=c*3,k=d*3
    const x=pos[j]-pos[i],y=pos[j+1]-pos[i+1],z=pos[j+2]-pos[i+2]
    const u=pos[k]-pos[i],v=pos[k+1]-pos[i+1],w=pos[k+2]-pos[i+2]
    const t=nx*(y*w-z*v)+ny*(z*u-x*w)+nz*(x*v-y*u)
    if(t<0)idx.push(a,d,c);else idx.push(a,c,d)
  }
  if(profile==='dome'){
    const sectors=80,ring=[.959,.87,.76,.64,.51,.38,.25,.14,.065,0]
    const top=vertex(b.x,b.z,0,1,0)
    for(let j=0;j<ring.length;j++){
      const h=ring[j],r=Math.sqrt(1-h*h)
      for(let i=0;i<sectors;i++){
        const t=i*Math.PI*2/sectors,u=r*Math.cos(t),v=r*Math.sin(t)
        vertex(b.x+u*b.w*.5,b.z+v*b.d*.5,u*2/b.w,h/rise,v*2/b.d)
      }
      for(let i=0;i<sectors;i++){
        const a=1+j*sectors+i,c=1+j*sectors+(i+1)%sectors
        if(j===0)tri(top,a,c,0,1,0)
        else{tri(a-sectors,a,c,0,1,0);tri(a-sectors,c,c-sectors,0,1,0)}
      }
    }
  }else{
    const alongX=profile==='barrel-x',sections=24
    const w=(alongX?b.d:b.w)*.5
    const at=(sign:number,r:number)=>({x:b.x+(alongX?sign*b.w*.5:r*b.w*.5),z:b.z+(alongX?r*b.d*.5:sign*b.d*.5)})
    for(let i=0;i<=sections;i++){
      const t=(i/sections-.5)*Math.PI,r=Math.sin(t),nx=r/w,ny=Math.cos(t)/rise
      for(const side of [-1,1]){
        const {x,z}=at(side,r)
        vertex(x,z,alongX?0:nx,ny,alongX?nx:0)
      }
      if(i){
        const a=(i-1)*2
        tri(a,a+1,a+2,0,1,0);tri(a+1,a+3,a+2,0,1,0)
      }
    }
    for(const sign of [-1,1]){
      const {x,z}=at(sign,0),nx=alongX?sign:0,nz=alongX?0:sign
      const centre=vertex(x,z,nx,0,nz,y0)
      for(let i=0;i<=sections;i++){
        const {x,z}=at(sign,Math.sin((i/sections-.5)*Math.PI))
        const a=vertex(x,z,nx,0,nz)
        if(i)tri(centre,a-1,a,nx,0,nz)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  return g
}

function stoneMaterial(site:HallSite,light:Sun,stone:T.Texture,lichen:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,uniforms:{...site.uniforms,stone:{value:stone},lichen:{value:lichen},...light},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying float finish,level;
      uniform sampler2D stone,lichen;
      uniform float density;
      uniform vec3 fogTint;
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 p=world.xz-courtyard.xy;
        float height=world.y-level;
        bool flatFace=abs(n.y)>.52,deck=finish>2.5&&finish<3.5,cap=finish>3.5&&finish<4.5;
        vec2 axis=vec2(abs(n.x)>abs(n.z)?p.y:p.x,height);
        vec2 uv=flatFace?p:axis;
        float grit=texture2D(stone,uv*.288).g-.071;
        float stain=texture2D(lichen,uv*vec2(.066,.052)+world.y*.003).r-.133;
        float flake=texture2D(lichen,uv*.253+vec2(.17,.48)).g;
        float shade=inShade(world,n);
        vec3 material=tint;
        if(finish<1.5||finish>2.5){
          vec2 grid=uv*(flatFace?(deck?vec2(.57,.86):vec2(.81,1.49)):vec2(.76,2.43));
          if(cap)grid=vec2(p.x+p.y*.86,height)*vec2(.91,1.33);
          float px=length(fwidth(grid)),fade=1.-smoothstep(.072,.34,px);
          grid+=vec2(grit*.31+stain*.18,grit*.24+flake*.092);
          grid.x+=.5*mod(floor(grid.y),2.);
          vec2 cell=floor(grid);
          float fleck=fract(52.982*fract(dot(cell,vec2(.0671,.00584))));
          vec2 toEdge=abs(fract(grid+.5)-.5);
          float gap=min(toEdge.x,toEdge.y);
          float joint=(1.-smoothstep(.007,.037+.31*px,gap))*min(1.,.045/max(.001,px));
          float chip=(1.-smoothstep(.025,.078,gap))*smoothstep(.086,.20,flake);
          float damp=1.-smoothstep(.07,1.1,abs(height));
          if(deck)damp=.53;
          if(cap)damp=1.-smoothstep(.05,1.56,height);
          float moss=smoothstep(.027,.116,stain+.41*grit+.035*damp+.012*shade+.036*chip);
          float crownShade=cap?.62+.38*smoothstep(.15,.68,n.y):1.;
          float mossFace=(.45+.55*smoothstep(-.76,.25,n.y))*crownShade;
          material*=mix(vec3(.72,.78,.76),vec3(1.21,1.14,1.01),fleck);
          material*=clamp(.97+grit*6.01+stain*1.39,.49,1.42);
          material=mix(material,material*vec3(.44,.63,.34),moss*.76*mossFace);
          material*=1.-.29*damp;
          material*=1.+fade*(.10*chip-(cap?.16:deck?.38:.49)*joint);
          if(deck&&flatFace){
            float blemish=texture2D(lichen,p*.042+vec2(.28,.14)).g;
            float chips=smoothstep(.111,.286,.57*stain+.80*blemish+.47*grit);
            material=mix(material,material*vec3(.56,.60,.55),chips*.51);
          }
          if(cap&&abs(n.y)<.5){
            float lint=1.-smoothstep(.045,.105,abs(height-.44));
            material=mix(material,material*vec3(1.29,1.28,1.18),lint*.53);
          }
        }else if(finish>1.5)material*=.83+.28*smoothstep(.07,.31,flake);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.267,.291,.274),vec3(.523,.588,.583),.5+.5*n.y);
        vec3 lit=material*(ambient*(1.-.55*shade)+sun*vec3(1.14,1.06,.945)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

function leaf(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.35,-.28,.06,0,-.46,.24,.35,-.28,.06,0,-1,.06],3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(10),2))
  const front=[0,1,2,2,1,4,2,4,3,0,2,3]
  g.setIndex(front);g.computeVertexNormals();g.setIndex(front.concat(front.slice().reverse()))
  return g
}
export function ruinsGeometry(site:HallSite,light:Sun,stone:T.Texture,lichen=stone){
  const parts=(site as RuinsArt).ruinsParts,batch=new Batch(),surface:number[]=[],datum:number[]=[],rng=random(261)
  let elements=0
  function mark(kind:number,level:number,count:number){
    elements+=count
    while(surface.length<batch.vertexCount){surface.push(kind);datum.push(level)}
  }
  function add(b:Block,c:number,kind:number,base:number){
    batch.part(cube,c,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(kind,base,cube.index!.count)
  }
  const wall=[0x85877e,0x909188,0x81857e,0x929288],trim=[0x95978e,0xa1a199,0x919189]
  for(const [i,p] of parts.entries()){
    for(const b of p.floors){
      const v=(b.kind==='roof'?0x858981:b.kind==='foundation'?0x76796e:0x898c83)
      add(b,v,b.kind==='foundation'?5:3,b.kind==='foundation'?p.base:b.y+b.h*.5)
    }
    for(const b of p.walls){
      const palette=b.kind==='lintel'||b.kind==='sill'?trim:wall
      add(b,palette[Math.floor(rng()*palette.length)],b.kind==='lintel'||b.kind==='sill'?1:0,p.base)
    }
    for(const b of site.sections[i].steps)add(b,0x928e79,3,b.y+b.h*.5)
    for(const q of p.reliefs){
      const mesh=ruinsReliefMesh(q)
      batch.part(mesh,p.style==='bell'?0x666d66:0x656d66,0,0,0)
      mark(4,q.box.y+q.box.h*.5,mesh.index!.count)
      mesh.dispose()
    }
  }
  const shell=elements,vine=leaf()
  for(const p of parts)for(const b of p.walls){
    if(b.kind!=='lintel'&&b.kind!=='wall')continue
    const along=b.w>b.d,length=Math.max(b.w,b.d),thick=Math.min(b.w,b.d),top=b.y+b.h*.5
    if(length<2.36||thick>1.59||b.h<.26)continue
    if(b.kind==='lintel')add({...b,y:top-.067,h:.084,w:b.w+(along?0:.067),d:b.d+(along?.067:0)},0x9ba08a,1,p.base)
    if(rng()>.46||b.y<p.base+.38)continue
    const num=Math.floor(length*.20*rng()+.7)
    for(let i=0;i<num;i++){
      const t=(rng()-.5)*(length-.72),side=rng()>.65?1:-1
      const x=b.x+(along?t:side*(b.w*.5+.037)),z=b.z+(along?side*(b.d*.5+.037):t),yaw=along?(side>0?0:Math.PI):side*Math.PI*.5
      const n=3+Math.floor(rng()*4)
      for(let j=0;j<n;j++){
        const r=.08+.10*rng(),offset=(j%2?1:-1)*(.023+.037*rng())
        batch.part(vine,j%2?0x526835:0x485740,x+(along?offset:0),top-j*.086,z+(along?0:offset),
          r*1.27,r*.80,r,0,yaw+(rng()-.5)*.58,(j%2?1:-1)*.40)
        mark(2,p.base,vine.index!.count)
      }
    }
  }
  vine.dispose()
  const mesh=batch.mesh(stoneMaterial(site,light,stone,lichen))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
