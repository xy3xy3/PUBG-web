import * as T from 'three'
import {exteriorLakawi,exteriorLakawiPanDistance,exteriorLakawiPanFrame,type CampHallBox,type LakawiStair} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube,random} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>&{yaw?:number}
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>,sky?:T.IUniform<T.Texture>}
type Shore=ReturnType<typeof exteriorLakawi>

function roofShade({roof:r,pitch}:Shore['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,n=9
  return Array.from({length:n},(_,i)=>{
    const t=(i+.5)/n
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/n}
  })
}

function turnedRail(b:CampHallBox&{yaw?:number}):Array<CampHallBox&{yaw?:number}>{
  if(!b.yaw||b.kind!=='rail')return dockRail(b)
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  return dockRail({...b,x:0,z:0}).map(q=>({...q,x:b.x+c*q.x+s*q.z,z:b.z-s*q.x+c*q.z,yaw:b.yaw}))
}

function boardShade(q:Box):Box[]{
  if(!q.yaw)return [q]
  const c=Math.cos(q.yaw),s=Math.sin(q.yaw),useX=q.w>q.d
  const number=Math.max(1,Math.ceil(Math.max(q.w,q.d)/1.65))
  const w=useX?q.w/number:q.w,d=useX?q.d:q.d/number
  return Array.from({length:number},(_,i)=>{
    const j=i-(number-1)*.5,u=useX?j*w:0,v=useX?0:j*d
    return {...q,x:q.x+c*u+s*v,z:q.z-s*u+c*v,w:Math.abs(c)*w+Math.abs(s)*d,d:Math.abs(s)*w+Math.abs(c)*d}
  })
}

type Point=Readonly<{x:number;z:number}>
function outlineDistance(poly:readonly Point[],x:number,z:number){
  let inside=false,small=Infinity
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
    small=Math.min(small,(x-a.x-dx*t)**2+(z-a.z-dz*t)**2)
    if((a.z>z)!==(b.z>z)&&x<a.x+dx*(z-a.z)/dz)inside=!inside
  }
  return Math.sqrt(small)*(inside?-1:1)
}
function boundPoly(outline:readonly Point[]){
  const l=Math.min(...outline.map(p=>p.x)),r=Math.max(...outline.map(p=>p.x))
  const n=Math.min(...outline.map(p=>p.z)),s=Math.max(...outline.map(p=>p.z))
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}
const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
type ShoulderPoint=Point&{radius:number}

// Not new shores or height fields: two narrow sediment traces from the
// landward apron on native grade, ending under the existing wooden necks.
function shoreShoulders(shore:Shore){
  const runs=[
    {zone:'north-shore',trail:[[17.7,-34.4,4.3],[24.8,-26.7,3.83],[34.5,-21.2,3.39],
      [41.2,-15.7,3.65],[44.1,-8.4,2.77],[48.7,-3.6,2.47]]},
    {zone:'south-shore',trail:[[-14.1,43.3,4.18],[-6.8,45.7,3.82],[1.1,47.1,3.39],
      [9.2,50.6,3.65],[18.8,51.5,2.99],[25.1,53.0,2.48]]},
  ]
  return runs.flatMap(({zone,trail})=>{
    const neck=shore.boardwalks.find(w=>w.id===zone+'-dry-neck')
    if(!neck)return []
    const path=trail.map(([x,z,radius])=>({x:x+shore.centre.x,z:z+shore.centre.z,radius}))
    path.push({...neck.from,radius:1.78})
    return [{...boundPoly(path),path}]
  })
}
function shoulderDistance(path:readonly ShoulderPoint[],x:number,z:number){
  let nearest=Infinity
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
    const radius=a.radius+(b.radius-a.radius)*t
    nearest=Math.min(nearest,Math.hypot(x-a.x-dx*t,z-a.z-dz*t)-radius)
  }
  return nearest
}

export function lakawiSite(shore=exteriorLakawi()){
  const parts=shore.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'timber' as const}))
  const boards=shore.boardwalks.flatMap(w=>[...w.floors,...w.walls].flatMap(boardShade))
  const patches=shore.aprons.map(a=>({...boundPoly(a.outline),outline:a.outline}))
  const site=surveySite(parts,[...shore.paving,...patches,...shore.pans],shore.clearings,true,[...shore.buildings.flatMap(roofShade),...boards],0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  for(let a=1;a<data.length;a+=2)data[a]=0
  function stamp(q:{x:number,z:number,w:number,d:number},extra:number,apply:(x:number,z:number)=>number){
    const a=Math.max(0,Math.floor((q.x-.5*q.w-extra-ox)/step)),b=Math.min(n-1,Math.ceil((q.x+.5*q.w+extra-ox)/step))
    const c=Math.max(0,Math.floor((q.z-.5*q.d-extra-oz)/step)),d=Math.min(n-1,Math.ceil((q.z+.5*q.d+extra-oz)/step))
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
      const x=ox+(i+.5)*step,z=oz+(j+.5)*step
      const u=x+.29*Math.sin(z*.33+x*.19)+.11*Math.sin(z*1.21-x*.42)
      const v=z+.28*Math.sin(x*.32-z*.19)+.13*Math.sin(x*.81+z*1.04)
      const k=2*(j*n+i)+1
      data[k]=Math.max(data[k],Math.round(apply(u,v)))
    }
  }
  for(const q of shore.paving)stamp(q,2.1,(x,z)=>123*ease((1.51-Math.max(Math.abs(x-q.x)-q.w*.5,Math.abs(z-q.z)-q.d*.5))/2.09))
  for(const q of patches)stamp(q,2.3,(x,z)=>172*ease((1.72-outlineDistance(q.outline,x,z))/2.37))
  for(const q of shoreShoulders(shore))stamp(q,5.8,(x,z)=>164*ease((.93-shoulderDistance(q.path,x,z))/2.02))
  for(const p of shore.pans)stamp(p,1.6,(x,z)=>248*ease((.43-exteriorLakawiPanDistance(p,x,z))/1.08))
  return {...site,bounds:shore.bounds}
}

function saltMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},sky:light.sky??{value:stone},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 world,face,tint;
      varying vec2 panUV;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;panUV=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish,level;
      varying vec3 world,face,tint;
      varying vec2 panUV;
      uniform sampler2D stone,grit,sky;
      uniform float density;
      uniform vec3 fogTint;
      float join(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.35,w+.34*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.095,.59,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 vertical=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
        vec2 uv=abs(n.y)>.63?at:vertical;
        float grain=texture2D(stone,uv*.344).r;
        float chips=texture2D(grit,uv*.422).g;
        float grime=texture2D(stone,uv*vec2(.31,.081)).g;
        float vapour=texture2D(stone,uv*.113+vec2(.26,.62)).r;
        vec3 paint=tint*clamp(.59+1.83*grain+1.26*chips,.52,1.34);
        if(finish<.5){
          vec2 board=vertical*vec2(.31,4.97);
          board.x+=.53*mod(floor(board.y),2.);
          float shade=fract(sin(floor(board.y)*1.818+floor(board.x)*7.59)*39.56);
          float fibre=texture2D(grit,vec2(vertical.x*.11,vertical.y*2.33)).r;
          paint*=.68+1.39*fibre+.22*shade;
          paint*=1.-.47*join(board.y,.058)-.25*join(board.x,.021);
          paint=mix(paint,paint*vec3(.54,.66,.55),.42*smoothstep(.087,.241,vapour+.39*grime));
        }else if(finish<1.5){
          float moss=1.-smoothstep(.033,.84,height+.62*vapour+.54*grime);
          paint=mix(paint,paint*vec3(.50,.61,.53),.63*moss);
          paint*=.87+.21*smoothstep(.07,.24,grain+.51*chips);
          paint*=1.-.15*max(join(uv.x*.56,.018),join(uv.y*.74,.019));
        }else if(finish<2.5){
          vec2 p=abs(n.x)>.03?at.yx:at;
          float rib=p.x*5.22,fold=.5+.5*cos(rib*6.283185);
          float plate=fract(sin(floor(p.x*.66)*.91+floor(p.y*.57)*7.3)*46.9);
          paint*=.78+.33*smoothstep(.14,.83,fold)*(1.-smoothstep(.103,.56,fwidth(rib)))+.14*plate;
          paint*=1.-.22*join(p.x*.66,.024)-.18*join(p.y*.57,.028);
          paint=mix(paint,vec3(.191,.127,.095),.42*smoothstep(.108,.244,grime+.43*chips+.28*vapour));
          if(n.y<-.60)paint*=.55;
        }else if(finish<4.5){
          // Plank grooves follow the actual traversable sloping deck;
          // they are not disconnected strips or an extra height field.
          vec2 p=finish<3.5?at:at.yx;
          float pitch=p.y*4.33;
          float tone=fract(sin(floor(pitch)*1.424)*44.8);
          float fibre=texture2D(grit,vec2(p.x*.092,p.y*1.76)).r;
          paint*=.72+1.22*fibre+.12*tone;
          if(n.y>.46)paint*=1.-.45*join(pitch,.067);
          if(n.y<-.49)paint*=.64;
        }else if(finish<5.5){
          float fibre=texture2D(stone,vertical*vec2(2.47,.082)).r;
          paint*=.72+1.31*fibre;
          paint=mix(paint,paint*vec3(.48,.59,.49),.37*smoothstep(.095,.244,vapour+.39*grime));
        }
        if(finish>6.5){
          // Restrained granular chalk: the pale piles read as salt, not
          // identical white cones or floating glowing markers.
          float saltSpots=smoothstep(.061,.233,grain+.54*chips);
          paint=mix(tint*vec3(.59,.57,.46),tint*vec3(1.12,1.11,1.025),saltSpots);
          paint*=.78+.22*smoothstep(.05,.52,height);
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.25,.28,.279),vec3(.659,.658,.616),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.48*shade)+sun*vec3(1.188,1.08,.917)*(1.-shade));
        if(finish>5.5&&finish<6.5){
          // Visual film on the exact bed, not an ocean shader or volume.
          // Pan interiors are dull mud with a small smooth sky reflection.
          vec2 p=at;float foot=length(fwidth(p));
          float rip=(1.-smoothstep(.15,.98,foot))*sin(p.x*1.97+p.y*.85)*cos(p.y*2.11+p.x*.81);
          float stain=smoothstep(.103,.245,vapour+.41*grime+.55*chips);
          float boundary=max(abs(panUV.x-.5),abs(panUV.y-.5));
          float crust=smoothstep(.34,.51,boundary+.16*(vapour-.11));
          vec3 nn=normalize(vec3(.006*rip+.003*sin(p.y*.75),1.,-.005*rip+.003*cos(p.x*.53)));
          vec3 v=normalize(delta),ray=reflect(-v,nn);
          vec2 reflectUV=vec2(atan(ray.z,ray.x)/6.283185+.5,asin(clamp(ray.y,-1.,1.))/3.141593+.5);
          vec2 dx=dFdx(reflectUV),dz=dFdy(reflectUV);
          dx.x-=floor(dx.x+.5);dz.x-=floor(dz.x+.5);
          vec3 skyColor=textureGrad(sky,reflectUV,dx,dz).rgb;
          float gray=dot(skyColor,vec3(.31,.48,.21));
          vec3 muddy=mix(vec3(.065,.061,.055),vec3(.139,.115,.090),stain);
          float sheen=(.18+.57*pow(1.-max(0.,dot(v,nn)),3.5))*(1.-.55*crust);
          vec3 cloud=mix(skyColor,vec3(gray),.67)*vec3(.91,.88,.81);
          lit=mix(muddy,cloud,sheen);
          lit=mix(lit,vec3(.223,.209,.173)*(.73+grain+.39*chips),crust*.39);
          lit*=1.-.34*shade;
        }
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

/** An unbroken flat slab whose *upper* plane follows the same continuous
 * ramp as the nav surface, including both ends in either direction. */
function deckRamp(batch:Batch,g:LakawiStair,thick=.19){
  const along=g.up.endsWith('x'),direction=g.up.startsWith('-')?-1:1
  const run=along?g.w:g.d,rise=g.high-g.low,span=Math.hypot(run,rise),angle=Math.atan2(direction*rise,run)
  const yaw=g.yaw??0,c=Math.cos(yaw),s=Math.sin(yaw),trim=Math.sin(angle)*thick*.5
  const x=g.x+(along?c:s)*trim,z=g.z+(along?-s:c)*trim
  const y=(g.low+g.high)*.5-Math.cos(angle)*thick*.5
  batch.box(0xa48d70,x,y,z,along?span:g.w,thick,along?g.d:span,along?0:-angle,yaw,along?angle:0)
  return along?4:3
}

function filmFace(p:Shore['pans'][number]){
  const pos:number[]=[],uv:number[]=[],f=exteriorLakawiPanFrame
  const write=(q:Point)=>{
    const x=q.x-p.x,z=q.z-p.z
    pos.push(x,0,z)
    uv.push(.5+(x*f.ux+z*f.uz)/(2*p.halfWidth),.5+(x*f.vx+z*f.vz)/(2*p.halfLength))
  }
  for(let i=0;i<p.outline.length;i++){
    write(p.center);write(p.outline[(i+1)%p.outline.length]);write(p.outline[i])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

function saltPile(seed:number){
  const rand=random(seed),m=7,points:number[][]=[],vs:number[]=[],uv:number[]=[]
  const rings=[[1,0],[.67,.29],[.31,.68]] as const
  const offset=rand()*.9
  for(const [r,y] of rings)for(let j=0;j<m;j++){
    const a=offset+j*Math.PI*2/m,k=.86+rand()*.20
    points.push([Math.cos(a)*r*k,y*(.89+rand()*.18),Math.sin(a)*r*k])
  }
  points.push([.08*(rand()-.5),1,.09*(rand()-.5)])
  const add=(...ix:number[])=>{for(const i of ix){const p=points[i];vs.push(...p);uv.push(.5+p[0]*.5,.5+p[2]*.5)}}
  for(let j=0;j<m;j++){
    const k=(j+1)%m
    for(let b=0;b<m*2;b+=m){add(b+j,b+m+j,b+k);add(b+k,b+m+j,b+m+k)}
    add(2*m+j,3*m,2*m+k)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vs,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

export function lakawiGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const shore=exteriorLakawi(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=1){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d,0,b.yaw??0)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of shore.buildings.entries()){
    const {model,steps}=site.sections[i],lumber=b.finish==='salt-timber'||b.style==='shore',r=b.roof
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,lumber?0x736a5a:0x73786f,f===r?5:2)
        if(f===r&&b.pitch){
          const hip=hippedRoof(f,b.pitch)
          batch.part(hip,b.style==='hall'?0x8b8881:b.style==='shore'?0x737d80:lumber?0x857f70:0x828175,f.x,f.y+f.h*.5,f.z)
          mark(2,hip.attributes.position.count)
          hip.dispose()
        }
      }else if(f.kind==='floor'&&lumber)box(f,0x978069,3)
      else box(f,0xa09a84)
    }
    for(const q of model.walls){
      if(q.kind==='rail')box(q,0x655c49,5)
      else if(q.kind==='column')box(q,lumber?0x736450:0x94978a,lumber?5:1)
      else if(q.kind==='partition')box(q,lumber?0x988c75:0xaeaa95,lumber?0:1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.51)box(q,0x8d806a,lumber?3:1)
      else box(q,lumber?0x868176:0xb3b5a2,lumber?0:1)
    }
    for(const t of steps)box(t.y+t.h*.5<=level+1e-5?{...t,y:t.y-.081,h:t.h+.162}:t,0xa6a08c)
  }
  for(const deck of shore.boardwalks){
    level=deck.grade.low
    for(const f of deck.floors)box(f,0x9e886a,3)
    for(const q of deck.walls.flatMap(turnedRail))box(q,q.kind==='rail'?0x78644c:0x73624f,5)
    for(const stair of deck.stairs)mark(deckRamp(batch,stair),cube.index!.count)
  }
  const shell=count
  const lumps=[saltPile(439),saltPile(117),saltPile(783)]
  const f=exteriorLakawiPanFrame
  for(const [i,p] of shore.pans.entries()){
    level=p.bed
    const film=filmFace(p)
    batch.part(film,0x99938b,p.x,p.film,p.z)
    mark(6,film.attributes.position.count);film.dispose()
    const rand=random(6979+i*29),quantity=p.w*p.d>470?6:4
    for(let k=0;k<quantity;k++){
      const col=k%2,row=Math.floor(k/2),rows=Math.ceil(quantity/2)
      const u=(col-.5)*p.halfWidth*(.93+.12*rand())+(rand()-.5)*1.24
      const v=((row+.5)/rows-.5)*p.halfLength*1.47+(rand()-.5)*1.31
      const x=p.x+f.ux*u+f.vx*v,z=p.z+f.uz*u+f.vz*v
      if(exteriorLakawiPanDistance(p,x,z)>-1.64)continue
      if(shore.boardwalks.some(w=>{
        const q=w.grade,dx=x-q.x,dz=z-q.z,c=Math.cos(q.yaw??0),s=Math.sin(q.yaw??0)
        return Math.abs(c*dx-s*dz)<q.w*.5+1.01&&Math.abs(s*dx+c*dz)<q.d*.5+1.01
      }))continue
      const g=lumps[(i+k)%3],radius=.29+rand()*.65,h=.128+rand()*.105
      batch.part(g,0xd7d1b7,x,p.film-.02,z,radius,h,radius*(.84+rand()*.31),0,rand()*Math.PI*2)
      mark(7,g.attributes.position.count)
    }
  }
  for(const piece of lumps)piece.dispose()
  for(const [i,b] of shore.buildings.entries()){
    const {model}=site.sections[i],lumber=b.finish==='salt-timber',r=b.roof
    level=b.base
    const trim=lumber?0x5c5a51:0x657168
    box({...r,w:r.w+.093,d:r.d+.093,h:.119,y:r.y-.041},trim,5)
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.20)continue
      const ext=Math.abs(q.x-b.bounds.x)>b.bounds.w*.5-.34||Math.abs(q.z-b.bounds.z)>b.bounds.d*.5-.34
      if(!ext)continue
      const across=q.w>q.d,w=Math.max(q.w,q.d),d=Math.min(q.w,q.d),head=q.y-q.h*.5
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h*.5-level)<.011)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.35||h>3.8)continue
      const rim=(u:number,y:number,a:number,h:number,c:number,tint=trim)=>
        box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?a:c,d:across?c:a,y,h},tint,5)
      rim(0,head+.049,w+.179,.098,d+.083)
      if(sill)rim(0,foot-.055,w+.247,.110,d+.177,lumber?0x857c69:0x9d9f8c)
      for(const k of [-1,1])rim(k*(w*.5+.046),(foot+head)*.5,.086,h,d+.089)
    }
  }
  const mesh=batch.mesh(saltMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
