import * as T from 'three'
import type {CampHall,CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube} from './scene/geometry.js'
import {hippedRoof} from './exteriorHip.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Readonly<Point&{w:number;d:number}>
type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
export type BootcampArtKind='main'|'east-warehouse'|'north-warehouse'|'service'|'village'|'village-timber'
export type BootcampArtPart=Readonly<{model:CampHall;kind:BootcampArtKind;key:string;roof?:CampHallBox;pitch?:Readonly<{h:number;a:number;c:number}>;accents?:readonly Bounds[];
  roofForm?:Readonly<{pieces:readonly CampHallBox[];parapets:readonly CampHallBox[];recessPanels:readonly CampHallBox[]}>}>
export type BootcampGroundPatch=Readonly<{outline:readonly Point[];ink:number;edge:number}>
type Plan={parts:readonly BootcampArtPart[];patches:readonly BootcampGroundPatch[];cutouts?:readonly BootcampGroundPatch[];clearings:readonly Bounds[];boundary?:Bounds}
const ramp=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}

function estimate(outline:readonly Point[]):Bounds{
  const l=Math.min(...outline.map(p=>p.x)),r=Math.max(...outline.map(p=>p.x))
  const n=Math.min(...outline.map(p=>p.z)),s=Math.max(...outline.map(p=>p.z))
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}
function apronDistance(poly:readonly Point[],x:number,z:number){
  let inside=false,d=Infinity
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz
    if(!len)continue
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len))
    d=Math.min(d,(x-a.x-t*dx)**2+(z-a.z-t*dz)**2)
    if((a.z>z)!==(b.z>z)&&x<a.x+dx*(z-a.z)/dz)inside=!inside
  }
  return (inside?-1:1)*Math.sqrt(d)
}
function paintStamps(site:HallSite,patches:readonly BootcampGroundPatch[],cutouts:readonly BootcampGroundPatch[]){
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,s=sunStep.value
  for(let k=1;k<data.length;k+=2)data[k]=0
  function stamp({outline,ink,edge}:BootcampGroundPatch,cut:boolean){
    const q=estimate(outline),d=edge+.95
    const l=Math.max(0,Math.floor((q.x-q.w*.5-d-ox)/s)),r=Math.min(n-1,Math.ceil((q.x+q.w*.5+d-ox)/s))
    const v=Math.max(0,Math.floor((q.z-q.d*.5-d-oz)/s)),e=Math.min(n-1,Math.ceil((q.z+q.d*.5+d-oz)/s))
    for(let j=v;j<=e;j++)for(let i=l;i<=r;i++){
      const x=ox+(i+.5)*s,z=oz+(j+.5)*s
      const u=x+.28*Math.sin(x*.43+z*.48)+.14*Math.sin(z*1.87-x*.29)
      const w=z+.32*Math.sin(z*.39-x*.63)+.12*Math.sin(x*1.43+z*.19)
      const a=ramp(.52-apronDistance(outline,u,w)/edge),k=2*(j*n+i)+1
      data[k]=Math.round(cut?data[k]*(1-a)+Math.min(data[k],ink)*a:Math.max(data[k],ink*a))
    }
  }
  for(const q of patches)stamp(q,false)
  for(const q of cutouts)stamp(q,true)
}

// This atlas remains the same R/G lookup as existing districts. Material
// islands are signed-distance stamps on the existing ground; no extra
// terrain or new overlay means no coplanar z-fighting with old paved paths.
export function bootcampArtSite({parts,patches,cutouts=[],clearings,boundary}:Plan){
  const sections=parts.map(({model})=>({model,finish:'plaster' as const}))
  const shade=parts.flatMap(({pitch,roof:r})=>!pitch||!r?[]:Array.from({length:8},(_,i)=>{
    const t=(i+.5)/8,{h,a,c}=pitch
    return {x:r.x,z:r.z,y:r.y+r.h*.5+h*t,w:r.w*(1-t)+2*a*t,d:r.d*(1-t)+2*c*t,h:h/8}
  }))
  const site=surveySite(sections,patches.map(q=>estimate(q.outline)),clearings,true,shade,0)
  paintStamps(site,patches,cutouts)
  return {...site,bounds:boundary??site.bounds,bootcampSurface:true as const,artParts:parts}
}
export type BootcampArtSite=ReturnType<typeof bootcampArtSite>

export const bootcampYardTint=`
  if(pad>.006){
    float nativeRoad=1.-smoothstep(.18,.40,road);
    float washed=texture2D(grit,xz*.034+vec2(.31,.57)).g;
    float bootWeather=smoothstep(.090,.243,.43*grain.r+.27*rock.r+.53*washed);
    float paving=smoothstep(.46,.85,pad);
    float earth=smoothstep(.015,.39,pad)*(1.-.88*paving);
    float fragments=smoothstep(.079,.228,.61*grain.g+.64*rock.g);
    float repair=smoothstep(.920,.974,pad);
    float lane=smoothstep(.863,.916,pad)*(1.-repair);
    vec3 gravel=mix(vec3(.169,.103,.061),vec3(.315,.198,.113),bootWeather)*(.60+.52*fragments);
    vec3 slab=mix(vec3(.115,.128,.129),vec3(.250,.244,.215),bootWeather)*(.63+.56*fragments);
    float dirt=smoothstep(.178,.30,washed*.77+grain.r*.49+cover.g*.32);
    slab=mix(slab,vec3(.219,.146,.100)*(1.+.22*fragments),dirt*.34);
    slab=mix(slab,slab*vec3(.64,.70,.73),repair*(.44+.37*fragments));
    slab=mix(slab,slab*vec3(1.14,1.09,.99),lane*.71);
    float weeds=smoothstep(.119,.287,grass.g*.79+.31*cover.g);
    lit=mix(lit,gravel,earth*nativeRoad*(.79-.41*weeds));
    lit=mix(lit,slab,paving*nativeRoad*(.95-.31*weeds));
  }
`
const palettes:Record<BootcampArtKind,readonly [number,number,number]>={
  main:[0xb9b7ac,0x838784,0x7f8179], 'east-warehouse':[0xa9ad9f,0x918076,0x717872],
  'north-warehouse':[0xa9aa9f,0x867269,0x808277], service:[0xacae9e,0x92968c,0x767d74],
  village:[0xb8ae93,0x7b8077,0x7f8275], 'village-timber':[0x977d63,0x7e796f,0x656e64],
}
function material(site:HallSite,light:Light,stone:T.Texture,wood:T.Texture){
  return new T.ShaderMaterial({vertexColors:true,uniforms:{...site.uniforms,stone:{value:stone},wood:{value:wood},...light},
    vertexShader:`
      attribute float faceClass,datum,variant;
      attribute vec2 topUV;
      varying vec3 tint,world,face;
      varying float finish,level,style;
      varying vec2 coverUV;
      void main(){
        world=position;face=normal;tint=color;finish=faceClass;level=datum;style=variant;coverUV=topUV;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      uniform sampler2D stone,wood;
      uniform float density;
      uniform vec3 fogTint;
      varying vec3 tint,world,face;
      varying vec2 coverUV;
      varying float finish,level,style;
      float grooves(float x,float width){
        float footprint=fwidth(x),a=abs(fract(x+.5)-.5);
        return (1.-smoothstep(width*.52,width+.29*footprint,a))*(1.-smoothstep(.125,.60,footprint));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 p=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 panel=vec2(abs(n.x)>abs(n.z)?p.y:p.x,height);
        vec2 uv=n.y>.47?p:panel;
        vec3 stoneColor=texture2D(stone,uv*.285).rgb;
        float weather=texture2D(wood,uv*vec2(.085,.056)+vec2(style*.57,.03)).r;
        float grit=texture2D(stone,uv*.602).g;
        float lichen=smoothstep(.085,.253,weather+stoneColor.g*.46);
        vec3 paint=tint*clamp(.58+1.27*stoneColor.r+1.41*grit,.53,1.45);
        if(finish>.5&&finish<1.5){
          // Weathered oxide on the main volume. Face-specific wash
          // preserves the cooler rear elevation instead of a wrapped stripe.
          float exposure=smoothstep(-.45,.65,.66*n.x-.74*n.z);
          float elevation=smoothstep(.34,1.21,height+.7*weather);
          float bands=smoothstep(2.68,3.48,height);
          float rainWash=smoothstep(.08,.27,.81*weather+.39*stoneColor.g);
          vec3 oxide=mix(vec3(.192,.091,.068),vec3(.342,.138,.105),rainWash);
          vec3 warm=mix(oxide*vec3(.93,.83,.78),oxide,.71*exposure);
          float coat=elevation*mix(.12,.45,bands)+bands*.48*exposure;
          paint=mix(paint,warm*clamp(.73+1.65*grit,.65,1.23),coat);
          paint*=1.-.22*(1.-smoothstep(.030,.143,abs(height-3.288)));
        }else if(finish>6.5&&finish<7.5){
          // Rough pale stair-step wings and their tall setback walls.
          // A uniform red belt made both sides look mirror-built.
          float damp=(1.-smoothstep(.08,.79,height+weather*.89));
          float joints=grooves(panel.x*.392+.28*style,.015);
          float seep=smoothstep(.112,.277,weather+.66*grit);
          paint*=1.-.36*damp-.13*joints;
          paint=mix(paint,paint*vec3(.70,.81,.80),seep*.19);
        }else if(finish>5.5&&finish<6.5&&n.y>.42){
          float seep=smoothstep(.088,.227,.69*stoneColor.g+.77*weather);
          float repair=smoothstep(-.36,.57,sin(p.x*.18+p.y*.113)+.65*sin(p.y*.27-p.x*.079));
          float joints=max(grooves(p.x*.219,.012),grooves(p.y*.183,.016));
          // Spalled coating varies within a slab, independent of the
          // section boxes that honor the shared collider.
          paint*=1.-joints*(.029+.075*seep);
          paint=mix(paint,paint*vec3(.58,.68,.66),.31*seep*(.58+.42*repair));
          paint*=.94+.12*repair;
        }else if(finish>8.5&&finish<9.5){
          // This panel is a real closed support below its visible rim. A
          // recessed color is not a texture-only aperture or missing slab.
          vec2 packed=abs(coverUV-.5);
          float border=smoothstep(.402,.486,max(packed.x,packed.y));
          float fine=grooves(uv.x*4.42,.057);
          paint*=mix(1.,.73,fine)*mix(1.,.70,border);
        }else if(finish>7.5&&finish<8.5){
          float cap=smoothstep(.36,.61,n.y);
          paint=mix(paint,paint*vec3(.85,.90,.93),.22*lichen);
          paint*=.92+.18*cap;
        }else if(finish>1.5&&finish<2.5){
          float damp=(1.-smoothstep(.033,.97,height+weather*.86));
          paint*=1.-.39*damp;
          paint=mix(paint,paint*vec3(.51,.66,.55),.42*lichen);
          paint*=1.-.17*grooves(panel.x*.63,.019);
        }else if(finish>2.5&&finish<3.5){
          float boards=grooves(panel.x*4.61,.054),sill=grooves(panel.y*.49,.024);
          float grain=texture2D(wood,vec2(panel.x*.61,panel.y*.082)).g;
          paint*=clamp(.61+1.85*grain-.47*boards-.18*sill,.41,1.42);
          paint=mix(paint,paint*vec3(.55,.66,.53),lichen*.31);
        }else if(finish>3.5&&finish<5.5&&n.y>.42){
          vec2 roof=coverUV;
          float corrugation=(finish<4.5?abs(n.x)>.035?p.y:p.x:p.x+p.y*.17);
          float ribs=.5+.5*cos(corrugation*28.588);
          paint*=.83+.18*ribs*(1.-smoothstep(.16,.70,fwidth(corrugation)*4.55));
          paint*=1.-.19*max(grooves(roof.x*4.,.022),grooves(roof.y*8.,.025));
          paint=mix(paint,vec3(.184,.122,.095),.26*lichen);
          if(finish<4.5){
            // Recess-like skylight paint, backed by the continuous roof.
            // Color and screen-space filtering, no cutout or hidden ledge.
            float box=min(abs(roof.y-.19),min(abs(roof.y-.44),abs(roof.y-.73)))*4.;
            vec2 du=clamp(vec2(fwidth(roof.x),4.*fwidth(roof.y)),vec2(.0005),vec2(.25));
            vec2 blade=vec2(abs(roof.x-.5),box);
            float frame=(1.-smoothstep(.146,.165+du.x,blade.x))*(1.-smoothstep(.146,.163+du.y,blade.y));
            float glass=(1.-smoothstep(.119,.135+du.x,blade.x))*(1.-smoothstep(.116,.139+du.y,blade.y));
            float edge=smoothstep(.10,.14,roof.y)*(1.-smoothstep(.923,.984,roof.y));
            float brace=max(grooves(roof.x*5.,.029),grooves(3.1*roof.x+3.6*roof.y,.021));
            vec3 panel=mix(vec3(.108,.097,.079),vec3(.046,.048,.044),glass);
            panel=mix(panel,vec3(.099,.111,.102),.61*brace*glass);
            paint=mix(paint,panel,frame*edge*.89);
          }
        }
        float shade=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.262,.260,.246),vec3(.589,.624,.623),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.46*shade)+sun*vec3(1.126,1.042,.928)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`})
}

export function bootcampArtGeometry(site:HallSite,light:Light,stone:T.Texture,wood=stone){
  const art=(site as BootcampArtSite).artParts
  const batch=new Batch(),klass:number[]=[],datums:number[]=[],styles:number[]=[]
  const uvs:{offset:number;end:number;box:Box;hatch?:Bounds}[]=[]
  let hipTris=0
  const add=(b:Box,color:number,finish:number,grade:number,style:number,top=false,hatch?:Bounds)=>{
    const offset=batch.vertexCount
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d)
    while(klass.length<batch.vertexCount){klass.push(finish);datums.push(grade);styles.push(style)}
    if(top)uvs.push({offset,end:batch.vertexCount,box:b,hatch})
  }
  for(let index=0;index<art.length;index++){
    const {model,kind,key,roof,pitch,accents,roofForm}=art[index],section=site.sections[index],tone=palettes[kind]
    const historic=kind==='main',warehouse=kind.endsWith('-warehouse'),timber=kind==='village-timber'
    const grade=Math.min(...model.floors.filter(b=>b.kind==='foundation'||b.kind==='floor').map(b=>b.y+b.h*.5))
    const raw=Math.max(...model.floors.filter(b=>b.kind==='roof').map(b=>b.w*b.d))
    const style=(index*.61803398+.37)%1
    for(const b of model.floors){
      const top=b.kind==='roof',major=top&&(roof?b===roof:b.w*b.d>=raw-.01)
      const recess=roofForm?.recessPanels.includes(b)??false
      const finish=recess?9:historic&&top?6:warehouse&&major?4:!historic&&!warehouse&&!kind.startsWith('service')&&major?5:0
      const roofTone=historic?(key==='west-spine'?0x818988:key.startsWith('south')?0x92948c:0x858984):tone[1]
      add(b,recess?0x454b4b:top?roofTone:tone[2],finish,grade,style,major||recess,major?accents?.[0]:undefined)
      if(major&&pitch){
        const g=hippedRoof(b,pitch,pitch.a>0),offset=batch.vertexCount
        batch.part(g,tone[1],b.x,b.y+b.h*.5,b.z)
        while(klass.length<batch.vertexCount){klass.push(finish);datums.push(grade);styles.push(style)}
        uvs.push({offset,end:batch.vertexCount,box:b})
        hipTris+=g.attributes.position.count/3;g.dispose()
      }
    }
    for(const b of model.walls){
      const stonework=b.kind==='rail'||b.kind==='column'
      const parapet=roofForm?.parapets.includes(b)??false
      const wallTone=historic&&key!=='west-spine'?(key.startsWith('north')?0xb3b8af:0xbebbb0):tone[0]
      const trim=key==='west-spine'?0x907870:key.startsWith('north')?0xa9aaa0:0x969c94
      add(b,parapet?trim:stonework?tone[2]:wallTone,parapet?8:stonework?0:historic?(key==='west-spine'?1:7):timber?3:2,grade,style)
    }
    for(const b of section.steps)add(b,0x99988b,0,grade,style)
  }
  const shell=(batch.vertexCount-3*hipTris)/cube.attributes.position.count*cube.index!.count+3*hipTris
  for(let index=0;index<art.length;index++){
    const {model,kind}=art[index],style=(index*.61803398+.37)%1
    for(const b of model.walls){
      if(b.kind!=='lintel'||Math.max(b.w,b.d)<1.2)continue
      const xAxis=b.w>b.d,wide=Math.max(b.w,b.d),y=b.y-b.h*.5
      // Dark line through solid frame, never fill an actual opening or
      // force a high near vertex bill on the smaller peripheral cottages.
      const tone=kind==='main'?0x65706b:kind.startsWith('village')?0x726759:0x64716e
      add({...b,y:y+.039,h:.078,w:xAxis?b.w+.095:b.w+.053,d:xAxis?b.d+.053:b.d+.095},tone,0,y,style)
      if(wide<2.42)continue
      for(const sign of [-1,1])add({x:b.x+(xAxis?sign*(b.w*.5+.028):0),z:b.z+(xAxis?0:sign*(b.d*.5+.028)),
        y:y-.61,w:xAxis?.087:b.w+.065,d:xAxis?b.d+.065:.087,h:1.22},tone,0,y,style)
    }
  }
  const mesh=batch.mesh(material(site,light,stone,wood)),g=mesh.geometry,count=g.attributes.position.count
  const a=new Float32Array(count*2)
  for(const {offset,end,box:b,hatch} of uvs){
    for(let i=offset;i<end;i++){
      const u=(g.attributes.position.getX(i)-b.x)/b.w+.5,v=(g.attributes.position.getZ(i)-b.z)/b.d+.5
      const alongX=b.w>b.d,cross=alongX?v:u
      const origin=hatch?(alongX?(hatch.z-b.z)/b.d:(hatch.x-b.x)/b.w)+.5:.5
      const width=hatch?(alongX?hatch.d/b.d:hatch.w/b.w):.30
      a[i*2]=(cross-origin)*.30/width+.5;a[i*2+1]=alongX?u:v
    }
  }
  g.setAttribute('faceClass',new T.Uint8BufferAttribute(klass,1));g.setAttribute('datum',new T.Float32BufferAttribute(datums,1))
  g.setAttribute('variant',new T.Float32BufferAttribute(styles,1));g.setAttribute('topUV',new T.BufferAttribute(a,2))
  g.computeBoundingSphere()
  return {mesh,shell}
}
