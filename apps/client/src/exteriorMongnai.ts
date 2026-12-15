import * as T from 'three'
import {exteriorMongnai,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube,random,Tau} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Grove=ReturnType<typeof exteriorMongnai>
type Palm=Grove['palms'][number]
type Frond={theta:number,length:number,rise:number,roll:number,shade:number}
const green=[0x4b632c,0x4a673b,0x64723d,0x3e5832]
const dry=[0x827546,0x715f38]

function palmShape({trunk,height,seed}:Palm){
  const rand=random(seed),base=trunk.y-trunk.h*.5
  const swivel=rand()*Tau,lean=Math.min(trunk.w,trunk.d)*(.08+.10*rand())
  const span=trunk.y+trunk.h*.5-base
  const centre=(t:number)=>{
    // Keep the lower contact centred on the same trunk as the walker.
    const drift=lean*Math.max(0,(t-.30)/.70)**1.7
    return [trunk.x+drift*Math.cos(swivel),base+t*span,trunk.z+drift*Math.sin(swivel)] as const
  }
  const fronds:Frond[]=Array.from({length:10},(_,i)=>{
    const shade=i>=8?dry[i-8]:green[i%4]
    return {theta:swivel+i*2.399963+rand()*.27,length:height*(i>=8?.26+.055*rand():.23+.117*rand()),
      rise:i>=8?-.54-.12*rand():[-.22,.09,-.10,.32,.17,-.16,.02,.45][i]+rand()*.12,
      roll:(rand()-.5)*.42,shade}
  })
  return {centre,fronds}
}
function frondWidth(t:number){return .013+.148*Math.sin(Math.PI*t)**.68}
function frondRise(t:number,rise:number){return (.78*(1-t)+rise)*t}

function shadows(p:Palm):Box[]{
  const {centre,fronds}=palmShape(p),origin=centre(1)
  const box=p.trunk,stem=[{...box,h:Math.min(box.h,p.height),y:box.y-box.h*.5+Math.min(box.h,p.height)*.5}]
  for(const [a,b] of [[.37,.55],[.55,.72],[.72,.88],[.88,1]]){
    const [x,y,z]=centre((a+b)*.5),width=(.94-.36*b)*Math.min(box.w,box.d)
    stem.push({...box,x,y,z,w:width,d:width,h:p.height*(b-a)})
  }
  // The atlas approximates broad fronds only, with gaps visible between
  // crowns. Leaving the thin stems and palms in the same cached chart
  // avoids adding a moving light or a terrain shadow render pass.
  const leaves=fronds.slice(0,8).flatMap(f=>Array.from({length:7},(_,i)=>{
    const t=(i+.72)/7,r=t*f.length,w=f.length*frondWidth(t)*.96
    return {x:origin[0]+r*Math.sin(f.theta),y:origin[1]+f.length*frondRise(t,f.rise),z:origin[2]+r*Math.cos(f.theta),
      w:w*(1+.22*Math.abs(Math.sin(f.theta))),d:w*(1+.22*Math.abs(Math.cos(f.theta))),h:.078}
  }))
  return [...stem,...leaves]
}

function roofShadows({roof:r,pitch}:Grove['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,n=9
  return Array.from({length:n},(_,i)=>{
    const t=(i+.5)/n
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/n}
  })
}

export function mongnaiSite(grove=exteriorMongnai()){
  const parts=grove.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'timber' as const}))
  const field={walls:[...grove.fences,...grove.palms.map(p=>p.trunk)],floors:[],stairs:[],entry:grove.entry}
  const site=surveySite([...parts,{model:field,finish:'timber'}],grove.paving,grove.clearings,true,
    [...grove.buildings.flatMap(roofShadows),...grove.palms.flatMap(shadows)],0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const u=x+.55*Math.sin(z*.33+x*.21)+.21*Math.sin(z*.93-x*.95)
    const v=z+.57*Math.sin(x*.44-z*.179)+.29*Math.sin(x*.71+z*1.07)
    let rim=Infinity
    for(const q of grove.paving){
      const dx=Math.abs(u-q.x)-q.w*.5,dz=Math.abs(v-q.z)-q.d*.5
      if(dx>2.9||dz>2.9)continue
      rim=Math.min(rim,Math.hypot(Math.max(dx,0),Math.max(dz,0))+Math.min(0,Math.max(dx,dz)))
    }
    const t=Math.max(0,Math.min(1,(2.35-rim)/3.29))
    data[2*(j*n+i)+1]=Math.round(225*t*t*(3-2*t))
  }
  // Trace the existing planted rows rather than paint a rectangular
  // garden. The gaps stay naturally darker turf. Slightly offset beds
  // describe years of partial ground wear without grading the soil.
  for(const row of new Set(grove.palms.map(p=>p.row))){
    const planted=grove.palms.filter(p=>p.row===row)
    const a=planted[0].trunk,b=planted[planted.length-1].trunk
    const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
    if(length<1)continue
    const ux=dx/length,uz=dz/length
    const loX=Math.max(0,Math.floor((Math.min(a.x,b.x)-4.5-ox)/step))
    const hiX=Math.min(n-1,Math.ceil((Math.max(a.x,b.x)+4.5-ox)/step))
    const loZ=Math.max(0,Math.floor((Math.min(a.z,b.z)-4.5-oz)/step))
    const hiZ=Math.min(n-1,Math.ceil((Math.max(a.z,b.z)+4.5-oz)/step))
    for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
      const x=ox+(i+.5)*step-a.x,z=oz+(j+.5)*step-a.z
      const along=x*ux+z*uz,across=x*uz-z*ux
      const offset=.28*Math.sin(along*.59+row*2.16)+.18*Math.sin(along*1.13+across*.44)
      const fringe=1.07+.32*Math.sin(along*.37+row)+.23*Math.sin(along*1.31)
      const lip=Math.hypot(Math.max(0,Math.abs(along-length*.5)-length*.5+.54),Math.abs(across-offset)*1.03)
      const t=Math.max(0,Math.min(1,(fringe+1.16-lip)/1.30))
      const streak=95+12*Math.sin(along*.51+row)+15*Math.sin(across*2.77+along*.39)
      const k=2*(j*n+i)+1
      data[k]=Math.max(data[k],Math.round(streak*t*t*(3-2*t)))
    }
  }
  return site
}

// A folded tapered blade with integral UVs for leaflet gaps. Both sides
// share the same sun-facing normal for leaf transmission (no alpha mesh).
function frond(rise:number,roll:number,segments:number){
  const pos:number[]=[],uv:number[]=[],tri:number[]=[]
  for(let i=0;i<=segments;i++){
    const t=i/segments,w=frondWidth(t),y=frondRise(t,rise)
    for(const s of [-1,0,1]){
      pos.push(s*w,y+s*w*roll-Math.abs(s)*w*.32,t)
      uv.push(s,t)
    }
    if(i)for(let s=0;s<2;s++){
      const a=(i-1)*3+s
      tri.push(a,a+3,a+1,a+1,a+3,a+4)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(tri)
  g.computeVertexNormals()
  g.setIndex(tri.concat(tri.slice().reverse()))
  return g
}

function plantationMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 world,face,tint;
      varying vec2 blade;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;blade=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish,level;
      varying vec3 world,face,tint;
      varying vec2 blade;
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      float seam(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.35,w+.36*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.09,.60,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world,sunDir=normalize(vec3(-.74,1.,-.47));
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec3 lit;
        if(finish>4.5){
          float flutter=blade.y*18.8-.71*abs(blade.x);
          float fine=1.-smoothstep(.13,.52,fwidth(flutter));
          float gap=abs(fract(flutter+.5)-.5);
          if(abs(blade.x)>.18&&gap<fine*(.024+.173*abs(blade.x)))discard;
          float edge=smoothstep(.01,.115,abs(blade.x));
          float vein=1.-.17*fine*sin(flutter*6.283);
          vec3 green=tint*(.72+.43*blade.y)*vein*mix(1.18,1.,edge);
          float sun=abs(dot(n,sunDir));
          lit=green*(vec3(.64,.68,.62)+sun*vec3(.82,.75,.48));
        }else{
          vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
          vec2 uv=abs(n.y)>.65?at:side;
          float dust=texture2D(grit,uv*.39).r;
          float mottling=texture2D(stone,uv*.231).g;
          float age=texture2D(stone,uv*vec2(.33,.088)).r;
          vec3 paint=tint*clamp(.57+1.82*mottling+1.22*dust,.52,1.31);
          if(finish<.5){
            float salt=1.-smoothstep(.04,1.09,height+.94*age);
            paint=mix(paint,paint*vec3(.55,.54,.40),salt*.49);
            paint*=1.-.16*max(seam(uv.x*.69,.016),seam(uv.y*.74,.014));
          }else if(finish<1.5){
            float row=height*5.15+.12*floor(side.x*.53);
            float tone=fract(sin(floor(row)*1.26+floor(side.x*.42)*6.48)*37.77);
            float fibre=texture2D(grit,vec2(side.x*.136,height*2.2)).r;
            paint*=.68+1.09*fibre+.17*tone;
            paint*=1.-.46*max(seam(row,.057),.44*seam(side.x*.54,.029));
            paint*=.73+.27*smoothstep(.07,.81,height+.72*age);
          }else if(finish<2.5){
            vec2 strip=abs(n.x)>abs(n.z)?at.yx:at;
            float ribs=strip.x*5.06,fold=.5+.5*cos(ribs*6.283185);
            paint*=.77+.37*smoothstep(.15,.86,fold)*(1.-smoothstep(.11,.53,fwidth(ribs)));
            paint*=1.-.23*seam(strip.x*.72,.017)-.16*seam(strip.y*.56,.017);
            paint=mix(paint,vec3(.234,.139,.085),.51*smoothstep(.10,.229,age+.55*mottling));
            if(n.y<-.64)paint*=.52;
          }else if(finish<3.5){
            float scars=height*6.7+.16*dust+.20*mottling;
            float rings=seam(scars,.077);
            paint*=1.-.49*rings;
            paint*=.81+.19*smoothstep(0.,.85,height+.17*age);
          }else{
            paint=mix(paint,vec3(.172,.106,.070),.32*smoothstep(.09,.235,dust+age));
          }
          float shade=inShade(world,n),sun=max(0.,dot(n,sunDir));
          vec3 ambient=mix(vec3(.258,.282,.264),vec3(.666,.661,.588),.5+.5*n.y);
          lit=paint*(ambient*(1.-.46*shade)+sun*vec3(1.18,1.059,.866)*(1.-shade));
        }
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

function stemGeometry(p:Palm,version:ReturnType<typeof palmShape>){
  const positions:number[]=[],uv:number[]=[],ix:number[]=[]
  const {trunk}=p,n=7
  const rows=[[0,1.02],[.047,.90],[.29,.83],[.53,.76],[.77,.64],[.966,.51],[1,.79]]
  for(const [r,k] of rows){
    const [x,y,z]=version.centre(r)
    for(let j=0;j<n;j++){
      const angle=Tau*j/n+(p.seed%97)/97,w=Math.cos(angle)*trunk.w*.5*k,d=Math.sin(angle)*trunk.d*.5*k
      positions.push(x+w,y-(r===0?.135:0),z+d)
      uv.push(j/n,r)
    }
  }
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n
    ix.push(a,c,b,b,c,d)
  }
  for(let j=1;j<n-1;j++)ix.push((rows.length-1)*n,(rows.length-1)*n+j+1,(rows.length-1)*n+j)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

export function mongnaiGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const grove=exteriorMongnai(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let datumY=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(datumY)}
  }
  function box(b:Box,color:number,mode=0){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,b] of grove.buildings.entries()){
    const {model,steps}=site.sections[i],timber=b.finish==='farm-timber',r=b.roof
    datumY=b.base
    for(const q of model.floors){
      if(q.kind==='roof'){
        box(q,timber?0x68594b:0x868678,q===r?4:2)
        if(q===r&&b.pitch){
          const hip=hippedRoof(q,b.pitch)
          batch.part(hip,timber?0x7c7769:0x7c8485,q.x,q.y+q.h*.5,q.z)
          mark(2,hip.attributes.position.count)
          hip.dispose()
        }
      }else box(q,timber?0x99856c:0xa3a487,q.kind==='floor'&&timber?4:0)
    }
    for(const q of model.walls){
      if(q.kind==='rail'||q.kind==='column'&&timber)box(q,timber?0x62594b:0x797a69,1)
      else if(q.kind==='partition')box(q,timber?0x7d735e:0xa6a28a,timber?1:0)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.55)box(q,0x93856e)
      else box(q,timber?0x8e8170:0xb7b8a2,timber?1:0)
    }
    for(const t of steps){
      const tread=t.y+t.h*.5<=datumY+1e-5?{...t,y:t.y-.095,h:t.h+.19}:t
      box(tread,timber?0x91836a:0xa49d81)
    }
  }
  for(const q of grove.fences){
    datumY=q.y-q.h*.5
    box(q,Math.max(q.w,q.d)>q.h*2?0x695945:0x786a53,1)
  }
  const palms=grove.palms.map(p=>({p,shape:palmShape(p)}))
  for(const {p,shape} of palms){
    datumY=shape.centre(0)[1]
    const stem=stemGeometry(p,shape)
    batch.part(stem,[0x92836b,0x9c8875,0xa39177][p.seed%3],0,0,0)
    mark(3,stem.index!.count)
    stem.dispose()
  }
  const leaves=(begin:number,end:number)=>{
    for(const {p,shape} of palms){
      const [x,y,z]=shape.centre(1)
      datumY=y-p.height
      for(const f of shape.fronds.slice(begin,end)){
        const blade=frond(f.rise,f.roll,begin===0?3:4)
        batch.part(blade,f.shade,x,y,z,f.length,f.length,f.length,0,f.theta)
        mark(5,blade.index!.count)
        blade.dispose()
      }
    }
  }
  leaves(0,7)
  const shell=count
  leaves(7,10)
  for(const [i,b] of grove.buildings.entries()){
    const {model}=site.sections[i],r=b.roof,timber=b.finish==='farm-timber'
    const trim=timber?0x544739:0x6a7467
    datumY=b.base
    box({...r,w:r.w+.08,d:r.d+.08,h:.119,y:r.y-.039},trim,4)
    for(const q of model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.2)continue
      const along=q.w>q.d,w=Math.max(q.w,q.d),depth=Math.min(q.w,q.d),head=q.y-q.h*.5
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h*.5-datumY)<.011)
      const foot=datumY+(sill?.h??0),h=head-foot
      if(h<.33||h>3.9)continue
      const rim=(u:number,y:number,a:number,h:number,c:number,colour=trim)=>
        box({x:q.x+(along?u:0),z:q.z+(along?0:u),w:along?a:c,d:along?c:a,y,h},colour,4)
      rim(0,head+.045,w+.166,.087,depth+.084)
      if(sill)rim(0,foot-.055,w+.222,.11,depth+.155,timber?0x857761:0x7b7c68)
      for(const sign of [-1,1])rim(sign*(w*.5+.038),(head+foot)*.5,.074,h,depth+.081)
    }
  }
  const mesh=batch.mesh(plantationMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
