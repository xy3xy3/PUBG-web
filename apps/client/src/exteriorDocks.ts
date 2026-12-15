import * as T from 'three'
import {exteriorDocksLayout,exteriorDocksParts,type CampHallBox,type DocksPart} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube} from './scene/geometry.js'

type Block=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

// Within the walker's continuous safety barrier use real spaced uprights
// and tubes. The pier and the sea then see the same slatted shadow.
export function dockRail(b:CampHallBox):CampHallBox[]{
  if(b.kind!=='rail')return [b]
  const alongX=b.w>b.d,length=Math.max(b.w,b.d),low=b.y-b.h/2
  const bars:CampHallBox[]=[]
  for(const [height,size] of [[b.h-.056,.112],[.48,.061],[.062,.124]])
    bars.push({...b,y:low+height,h:size,w:alongX?length:size,d:alongX?size:length})
  const count=Math.ceil(length/2.5)
  for(let i=0;i<=count;i++){
    const t=(i/count-.5)*(length-.14)
    bars.push({...b,x:b.x+(alongX?t:0),z:b.z+(alongX?0:t),h:b.h-.14,w:.084,d:.084})
  }
  return bars
}

type Point=Readonly<{x:number;z:number}>
type Pad=ReturnType<typeof exteriorDocksLayout>['pavingPolygons'][number]
type DocksArt=HallSite&{docksParts:readonly DocksPart[]}
const envelope=(q:readonly Point[])=>{
  const l=Math.min(...q.map(p=>p.x)),r=Math.max(...q.map(p=>p.x))
  const n=Math.min(...q.map(p=>p.z)),s=Math.max(...q.map(p=>p.z))
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}
function edge(q:readonly Point[],x:number,z:number){
  let near=Infinity,inside=false
  for(let i=0,j=q.length-1;i<q.length;j=i++){
    const a=q[j],b=q[i],dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz
    if(!len)continue
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len))
    near=Math.min(near,(x-a.x-t*dx)**2+(z-a.z-t*dz)**2)
    if((a.z>z)!==(b.z>z)&&x<a.x+dx*(z-a.z)/dz)inside=!inside
  }
  return Math.sqrt(near)*(inside?-1:1)
}
function paving(site:HallSite,marks:readonly Pad[]){
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,s=sunStep.value
  for(let i=1;i<data.length;i+=2)data[i]=0
  for(const q of marks){
    const {x,z,w,d}=envelope(q.outline),earth=q.tone==='earth',feather=earth?1.58:1.08,margin=feather+.65
    const l=Math.max(0,Math.floor((x-w*.5-margin-ox)/s)),r=Math.min(n-1,Math.ceil((x+w*.5+margin-ox)/s))
    const a=Math.max(0,Math.floor((z-d*.5-margin-oz)/s)),b=Math.min(n-1,Math.ceil((z+d*.5+margin-oz)/s))
    const ink=earth?96:223
    for(let j=a;j<=b;j++)for(let i=l;i<=r;i++){
      const u=ox+(i+.5)*s,v=oz+(j+.5)*s
      const X=u+.306*Math.sin(v*.36+u*.28)+.12*Math.sin(v*1.43-u*.25)
      const Z=v+.27*Math.sin(u*.52-v*.37)+.13*Math.sin(u*1.17+v*.49)
      const t=Math.max(0,Math.min(1,.55-edge(q.outline,X,Z)/feather)),k=2*(j*n+i)+1
      data[k]=Math.round(data[k]+(ink-data[k])*t*t*(3-2*t))
    }
  }
}

export function docksSite():DocksArt{
  const parts=exteriorDocksParts(),layout=exteriorDocksLayout()
  const sections=parts.map(p=>({model:{...p,walls:p.walls.flatMap(dockRail)},finish:'rust' as const}))
  // Area and tint are independent of the source image and lake/sea
  // polygon. The green channel never replaces the active road mask.
  const marks=layout.pavingPolygons
  const bounds=marks.map(q=>envelope(q.outline))
  const clearing=parts.filter(p=>p.group==='warehouse').map(p=>p.bounds)
  const site=surveySite(sections,bounds,clearing,false,[],0)
  const {x,z,w,d}=layout.bounds
  site.uniforms.courtyard.value.set(x,z,w*.5,d*.5)
  paving(site,marks)
  return {...site,bounds:layout.bounds,docksParts:parts}
}

export const docksGroundTint=`
  if(pad>.004){
    float tideRoad=1.-smoothstep(.12,.405,road);
    float drySlope=smoothstep(.32,1.08,world.y);
    float wash=texture2D(grit,xz*.052+vec2(.51,.28)).r;
    float mottled=smoothstep(.063,.267,.45*grain.r+.62*wash+.41*rock.g);
    float total=smoothstep(.026,.337,pad);
    float poured=smoothstep(.415,.772,pad);
    vec3 redBank=mix(vec3(.135,.073,.045),vec3(.230,.138,.086),mottled);
    vec3 grayYard=mix(vec3(.104,.111,.104),vec3(.233,.213,.182),mottled);
    float growthEdge=smoothstep(.187,.343,.71*grass.g+.48*wash+.42*cover.g);
    float spill=smoothstep(.159,.322,.72*wash+.57*rock.g+.59*cover.r);
    vec2 q=xz*vec2(.15,.188);
    vec2 rim=abs(fract(q+.5)-.5);
    float fissure=(1.-smoothstep(.004,.020,min(rim.x,rim.y)))*(1.-smoothstep(.053,.282,length(fwidth(q))));
    grayYard*=1.-.21*fissure;
    grayYard=mix(grayYard,grayYard*vec3(.58,.69,.64),spill*.36);
    lit=mix(lit,mix(redBank,grayYard,poured),total*tideRoad*drySlope*(.94-.42*growthEdge));
  }
`

export function dockMaterial(site:HallSite,light:Sun,stone:T.Texture,grit:T.Texture,masonry=false){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,
      fogTint:light.fogTint,grade:{value:site.grade}},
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
      uniform sampler2D stone,grit;
      uniform float density,grade;
      uniform vec3 fogTint;
      float seam(float p,float size){
        float pixel=fwidth(p);
        return (1.-smoothstep(.0,size+pixel*.4,abs(fract(p+.5)-.5)))*
          (1.-smoothstep(.07,.54,pixel))*min(1.,size/max(.001,pixel));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float level=world.y-grade;
        bool flatFace=abs(n.y)>.5;
        vec2 uv=flatFace?at:vec2(at.x+at.y,level);
        float fleck=texture2D(stone,uv*.42).g-.071;
        float gritValue=texture2D(grit,uv*.22).r;
        vec3 paint=tint*clamp(.66+fleck*3.5+gritValue*1.64,.44,1.29);
        if(finish<.5){
          // Salt-darkened piers and precast slabs.
          paint*=1.-.38*max(seam(uv.x*.31,.008),seam(uv.y*.31,.008));
          float salt=1.-smoothstep(.20,.59,world.y+fleck*2.);
          paint*=mix(vec3(1.),vec3(.24,.35,.26),salt);
        }else if(finish<2.5){
          vec2 board=finish<1.5?uv:uv.yx;
          float v=board.y*3.45;
          float grain=texture2D(grit,board*vec2(.102,1.51)).r;
          paint*=clamp(.46+1.88*grain+.10*cos(floor(v)*3.815),.46,1.22);
          float boardEnd=board.x*.24+floor(v)*.31;
          paint*=1.-.62*seam(v,.065)-.47*seam(boardEnd,.008);
          float pin=length(vec2(abs(fract(boardEnd+.5)-.5)*4.16-.065,(abs(fract(v)-.5)-.245)/3.45));
          paint*=.58+.42*smoothstep(.007,.018,pin);
          paint*=.38+.62*smoothstep(.03,.82,world.y+fleck);
        }else if(finish<3.5){
          float rib=uv.x*5.6;
          float fold=.5+.5*cos(6.283*fract(rib));
          paint*=mix(1.,.68+.51*smoothstep(.18,.74,fold),1.-smoothstep(.16,.69,fwidth(rib)));
          float rust=smoothstep(.023,.078,fleck+gritValue*.078);
          paint=mix(paint,vec3(.22,.083,.031),rust*.46);
        }else if(finish<4.5){
          float band=(uv.x+uv.y)*2.45;
          float dark=smoothstep(-.06,.06,sin(band*6.283));
          paint*=mix(.56,.079+.921*dark,1.-smoothstep(.08,.57,fwidth(band)));
        }
        ${masonry?`
          if(finish>5.5){
            vec2 brick=uv*vec2(2.7,5.84);
            brick.x+=.5*mod(floor(brick.y),2.);
            float mortar=max(seam(brick.x,.066),seam(brick.y,.093));
            float variation=.94+.14*fract(sin(dot(floor(brick),vec2(31.1,37.13)))*93.18);
            paint=mix(paint*variation,vec3(.39,.31,.24),mortar*.64);
            paint*=.63+.37*smoothstep(1.85,2.68,level+fleck*3.);
          }
        `:''}
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.34,.357,.34),vec3(.56,.63,.69),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.35*shade)+sun*vec3(1.17,1.06,.93)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

// The original dockMaterial above still belongs to other charts such as
// Georgopol. This program and its per-box finish tags are Docks only.
function cargoMaterial(site:HallSite,light:Sun,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},...light},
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
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      float mark(float p,float w){
        float foot=fwidth(p);
        return (1.-smoothstep(w*.45,w+.28*foot,abs(fract(p+.5)-.5)))*(1.-smoothstep(.106,.61,foot));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        float up=n.y,height=world.y-level;
        vec2 p=world.xz-courtyard.xy;
        vec2 faceUV=vec2(abs(n.x)>.55?p.y:p.x,height);
        vec2 uv=abs(up)>.51?p:faceUV;
        float fleck=texture2D(stone,uv*.348).g;
        float broad=texture2D(grit,uv*vec2(.088,.067)+vec2(.21,.57)).r;
        float gritValue=texture2D(grit,uv*.197).r;
        float patina=smoothstep(.075,.238,broad*.84+.46*fleck);
        vec3 pigment=tint;
        if(finish<.5||finish>5.5&&finish<6.5){
          // Concrete darkens at the grounded edge; no varnished orange
          // planks or painted geometric slope beneath the real supports.
          float concreteSeam=max(mark(uv.x*.265,.025),mark(uv.y*.249,.022));
          float mildewed=(1.-smoothstep(.14,.79,height+.38*patina))*.62*patina;
          pigment*=1.-.22*concreteSeam;
          pigment=mix(pigment,pigment*vec3(.49,.58,.48),mildewed);
          if(finish<.5)pigment*=.62+.38*smoothstep(.13,.86,world.y+.21*patina);
        }else if(finish<2.5){
          vec2 board=finish<1.5?uv:uv.yx;
          float across=board.y*3.9,ends=board.x*.248+.36*floor(across);
          float weave=texture2D(grit,board*vec2(.134,1.24)).r;
          float fibre=.58+1.52*weave+.082*cos(floor(across)*3.672);
          pigment*=clamp(fibre,.49,1.15)*(1.-.39*mark(across,.054)-.35*mark(ends,.013));
          pigment*=.53+.47*smoothstep(.04,.86,world.y+.24*patina);
        }else if(finish<3.5||finish>7.5){
          float rhythm=faceUV.x*(finish<3.5?5.08:4.46);
          float corrugation=.76+.26*smoothstep(.19,.81,.5+.5*cos(6.28318*rhythm));
          float strip=1.-smoothstep(.129,.59,fwidth(rhythm));
          float stained=smoothstep(.112,.265,broad*.68+.78*fleck);
          pigment*=mix(1.,corrugation,strip*(1.-abs(up)));
          pigment=mix(pigment,vec3(.252,.128,.064),stained*(finish<3.5?.22:.31));
          pigment*=.79+.21*smoothstep(.21,1.3,height+.36*broad);
        }else if(finish<5.5){
          if(up>.45){
            bool transverse=finish<4.5;
            vec2 roofUV=transverse?p.yx:p;
            float seamDir=roofUV.x*.558,splices=roofUV.y*.139+.24*floor(seamDir);
            float panel=max(mark(seamDir,.026),.72*mark(splices,.011));
            float weathering=smoothstep(.085,.236,.72*broad+.69*fleck);
            pigment*=1.-.29*panel;
            pigment=mix(pigment,pigment*vec3(.63,.70,.68),weathering*.62);
            float olderLead=smoothstep(.151,.259,.71*broad+.57*gritValue);
            pigment=mix(pigment,vec3(.245,.249,.229),olderLead*.21);
          }else if(up<-.45)pigment=vec3(.264,.289,.274);
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.268,.285,.279),vec3(.569,.624,.656),.5+.5*up);
        vec3 lit=pigment*(ambient*(1.-.44*shade)+sun*vec3(1.18,1.085,.922)*(1.-shade));
        lit*=clamp(.73+.69*gritValue+.73*fleck,.55,1.36);
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

const warehouseTone={
  'grey-corrugate':[0x8e9290,0x777d7b,0x747d7c],
  'salt-grey':[0x8d9896,0x7e8176,0x747f7a],
  'red-corrugate':[0x92918a,0x886e63,0x8e5f51],
  concrete:[0x8c8a7b,0x797b76,0x777d75],
  'tidal-timber':[0x6d7772,0x5d6969,0x6f7770],
} satisfies Record<DocksPart['finish'],readonly number[]>

export function docksGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const art=site as DocksArt,batch=new Batch(),surface:number[]=[],datum:number[]=[]
  const iron=0x3a4a4b,saltIron=0x85857a,wood=0x747a70,damp=0x71766c
  let count=0
  function mark(kind:number,level:number,tris:number){
    count+=tris
    while(surface.length<batch.vertexCount){surface.push(kind);datum.push(level)}
  }
  function add(b:Block,color:number,kind:number,base:number){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(kind,base,cube.index!.count)
  }
  for(const [i,p] of art.docksParts.entries()){
    const [wall,roof,trim]=warehouseTone[p.finish]
    const {model,steps}=site.sections[i]
    for(const b of model.floors){
      const cap=b.kind==='roof',board=b.kind==='floor'&&p.berth
      add(b,cap?roof:board?wood:0x959a8d,cap?(b.w>b.d?4:5):board?(b.w>b.d?1:2):0,b.y+b.h*.5)
    }
    for(const [j,b] of model.walls.entries()){
      if(p.group==='apron'){
        add(b,[0x586f74,0x886c53,0x635c52,0x768184,0x9a7153][j%5],8,b.y-b.h*.5)
      }else if(b.kind==='rail'){
        add(b,b.h<.115?saltIron:iron,7,p.base)
      }else if(b.kind==='column'){
        add(b,p.berth?damp:iron,p.berth?0:7,p.base)
      }else{
        add(b,b.kind==='lintel'?trim:wall,p.finish==='salt-grey'?6:3,
          p.tier?(b.z<p.roofPieces[0].z+p.roofPieces[0].d*.5?p.tier.north:p.tier.south):p.base)
      }
    }
    for(const b of steps)add(b,p.berth?0x7c7f73:0x97988c,
      p.berth?(b.w>b.d?1:2):0,b.y+b.h*.5)
  }
  const shell=count,fender=new T.TorusGeometry(.31,.079,5,12)
  for(const p of art.docksParts){
    if(p.group==='apron'){
      for(const b of p.walls){
        for(const dy of [-1,1]){
          add({...b,y:b.y+dy*(b.h*.5-.052),h:.089,w:b.w+.032,d:b.d+.043},0x56554a,7,p.base)
        }
      }
      continue
    }
    if(p.berth){
      const b=p.berth.deckPieces[0],wet=p.berth.wetStep,y=b.y+b.h*.5
      for(const side of [-1,1]){
        const x=b.x+side*(b.w*.5-.034)
        add({x,y:y-.37,z:b.z,w:.128,h:.26,d:b.d-.13},0x444e4c,7,y)
        const sections=Math.max(1,Math.floor(b.d/7.0))
        for(let j=1;j<=sections;j++){
          const z=b.z+(j/(sections+1)-.5)*b.d
          if(Math.abs(z-wet.z)<wet.d*.5+.97&&Math.abs(x-wet.x)<wet.w*.5+2.4)continue
          batch.part(fender,0x354241,x+side*.11,y-.61,z,1,1,1,0,Math.PI*.5,0)
          mark(7,y,fender.index!.count)
        }
      }
      continue
    }
    const [, ,trim]=warehouseTone[p.finish]
    for(const b of p.walls){
      const along=b.w>b.d,length=Math.max(b.w,b.d),thick=Math.min(b.w,b.d)
      if(thick>.39||length<1.07)continue
      // Narrow flashing and frame caps sit only on real shared walls.
      // They end at the edge of each true door, not across the opening.
      if(b.kind==='lintel'||b.kind==='sill'){
        const h=Math.min(.089,b.h*.61),y=b.y+(b.kind==='lintel'?-1:1)*(b.h*.5-h*.58)
        add({...b,y,h,w:along?b.w:b.w+.055,d:along?b.d+.055:b.d},trim,7,p.base)
      }else if(b.kind==='wall'&&length>2.0&&b.h>3.3){
        const columns=Math.max(1,Math.floor(length/4.8))
        for(let j=0;j<=columns;j++){
          const t=(j/columns-.5)*(length-.14)
          add({...b,x:b.x+(along?t:0),z:b.z+(along?0:t),w:along?.103:thick+.056,d:along?thick+.056:.103},trim,7,p.base)
        }
      }
    }
  }
  fender.dispose()
  const mesh=batch.mesh(cargoMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
