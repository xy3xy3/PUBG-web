import * as T from 'three'
import {exteriorHeight,exteriorSchoolLayout,exteriorSchoolParts,type CampHallBox,type SchoolPart} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube} from './scene/geometry.js'

type Point=Readonly<{x:number;z:number}>
type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Ink=ReturnType<typeof exteriorSchoolLayout>['pavingPolygons'][number]
type SchoolBatch=HallSite&{schoolSurface:true,schoolParts:readonly SchoolPart[]}

const extent=(points:readonly Point[])=>{
  const l=Math.min(...points.map(p=>p.x)),r=Math.max(...points.map(p=>p.x))
  const n=Math.min(...points.map(p=>p.z)),s=Math.max(...points.map(p=>p.z))
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}
function distance(points:readonly Point[],x:number,z:number){
  let nearest=Infinity,inside=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[j],b=points[i],u=b.x-a.x,v=b.z-a.z,s=u*u+v*v
    if(!s)continue
    const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/s))
    nearest=Math.min(nearest,(x-a.x-u*t)**2+(z-a.z-v*t)**2)
    if((a.z>z)!==(b.z>z)&&x<a.x+u*(z-a.z)/v)inside=!inside
  }
  return (inside?-1:1)*Math.sqrt(nearest)
}
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}

// R is the original local height shadow. G remains a single byte of
// color/coverage. Stamps drape on the real slope, not on an added slab.
function paint(site:HallSite,marks:readonly Ink[]){
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,s=sunStep.value
  for(let k=1;k<data.length;k+=2)data[k]=0
  for(const q of marks){
    const b=extent(q.outline),edge=q.tone==='earth'?2.13:1.12,margin=edge+1
    const l=Math.max(0,Math.floor((b.x-b.w*.5-margin-ox)/s)),r=Math.min(n-1,Math.ceil((b.x+b.w*.5+margin-ox)/s))
    const a=Math.max(0,Math.floor((b.z-b.d*.5-margin-oz)/s)),d=Math.min(n-1,Math.ceil((b.z+b.d*.5+margin-oz)/s))
    const ink=q.tone==='asphalt'?182:q.tone==='concrete'?242:88
    for(let j=a;j<=d;j++)for(let i=l;i<=r;i++){
      const x=ox+(i+.5)*s,z=oz+(j+.5)*s
      const u=x+.31*Math.sin(x*.51+z*.36)+.095*Math.sin(z*1.76-x*.22)
      const v=z+.27*Math.sin(z*.44-x*.67)+.13*Math.sin(x*1.24+z*.21)
      const f=smooth(.56-distance(q.outline,u,v)/edge),k=2*(j*n+i)+1
      data[k]=Math.round(data[k]+(ink-data[k])*f)
    }
  }
}

function localSchool(east:boolean):SchoolBatch{
  const layout=exteriorSchoolLayout(),parts=exteriorSchoolParts().filter(p=>(p.group==='apartments')===east)
  const marks=layout.pavingPolygons.filter(p=>(p.group==='apartments')===east)
  const padded=marks.map(q=>extent(q.outline)),low:number[]=[]
  // Match local ground receivers; the global sea/fog/height map is unchanged.
  for(const b of [...parts.map(p=>p.bounds),...padded]){
    for(const dx of [-.5,0,.5])for(const dz of [-.5,0,.5])
      low.push(exteriorHeight('br',b.x+dx*(b.w+8),b.z+dz*(b.d+8)))
  }
  const inside=marks.flatMap(q=>{
    // Keep planted margins and gaps. Only confidently interior strips
    // participate in tree suppression, not the site's outer rectangle.
    const b=extent(q.outline),out:ReturnType<typeof extent>[]=[]
    for(let z=b.z-b.d*.5+3;z<b.z+b.d*.5;z+=6){
      let lo=Infinity,hi=-Infinity
      const flush=()=>{
        if(hi>=lo)out.push({x:(lo+hi)*.5,z,w:hi-lo+6,d:6})
        lo=Infinity;hi=-Infinity
      }
      for(let x=b.x-b.w*.5+3;x<b.x+b.w*.5;x+=6){
        if(distance(q.outline,x,z)<-2.95){lo=Math.min(lo,x);hi=x}else flush()
      }
      flush()
    }
    return out
  })
  const sections=parts.map(model=>({model,finish:'plaster' as const}))
  const base=surveySite(sections,padded,[...parts.map(p=>p.bounds),...inside],
    false,[],Math.min(...low)-.3,undefined,east?512:640)
  const west=layout.districts.campus,annex=layout.districts.annex
  const bounds=east?layout.districts.apartments:extent([west,annex].flatMap(b=>[
    {x:b.x-b.w*.5,z:b.z-b.d*.5},{x:b.x+b.w*.5,z:b.z+b.d*.5},
  ]))
  base.uniforms.courtyard.value.set(bounds.x,bounds.z,bounds.w*.5,bounds.d*.5)
  paint(base,marks)
  return {...base,bounds,schoolSurface:true,schoolParts:parts}
}
export function schoolSite(){return localSchool(false)}
export function schoolEastSite(){return localSchool(true)}

export const schoolGroundTint=`
  if(pad>.005){
    float schoolRoad=1.-smoothstep(.13,.405,road);
    float wornArea=smoothstep(.031,.340,pad);
    float paving=smoothstep(.37,.653,pad);
    float stoneApron=smoothstep(.727,.918,pad);
    float scuff=texture2D(grit,xz*.044+vec2(.37,.19)).g;
    float grainFilm=smoothstep(.072,.256,.56*grain.r+.32*scuff+.56*rock.r);
    vec3 soil=mix(vec3(.139,.100,.066),vec3(.222,.161,.105),grainFilm);
    vec3 tar=mix(vec3(.068,.072,.066),vec3(.149,.139,.119),grainFilm);
    vec3 cement=mix(vec3(.142,.149,.138),vec3(.240,.218,.180),grainFilm);
    float weed=smoothstep(.137,.29,.68*grass.g+.47*scuff+.26*cover.g);
    vec2 course=xz*vec2(.113,.138);
    vec2 shortEdge=abs(fract(course+.5)-.5);
    float joint=(1.-smoothstep(.003,.019,min(shortEdge.x,shortEdge.y)))
                *(1.-smoothstep(.03,.20,length(fwidth(course))));
    float frayed=smoothstep(.127,.237,.80*scuff+.43*rock.g+.54*cover.g);
    float patchwork=smoothstep(.141,.247,scuff*.86+cover.r*.56+rock.r*.31);
    float chips=smoothstep(.188,.311,.54*grass.g+.72*scuff+.55*grain.g);
    cement=mix(cement,cement*vec3(.61,.74,.61),.32*frayed)*(1.-.15*joint);
    tar=mix(tar,tar*vec3(.49,.56,.53),.47*patchwork);
    vec3 yardTone=mix(soil,mix(tar,cement,stoneApron),paving);
    float edgeFlutter=.97-.26*chips-.15*weed;
    lit=mix(lit,yardTone,schoolRoad*wornArea*edgeFlutter);
  }
`

const paints={
  'pale-stone':[0xa9a595,0x949487,0x8b8c7d,0x777973],
  'warm-brick':[0xa7846b,0x88786b,0x92715f,0x827d72],
  'weathered-gray':[0x9c9c8d,0x828983,0x7c8982,0x77837e],
  'soft-stucco':[0xb0a793,0x8e8b7d,0x9d9582,0x8d867a],
  'dark-brick':[0x81796a,0x6e7777,0x807762,0x716d63],
} satisfies Record<SchoolPart['finish'],readonly number[]>
const BasinFloor=5,BasinWall=6,Deck=7,BasinTread=8,GymFloor=9
function paletteMode(p:SchoolPart){
  const tone=p.basin?5:Object.keys(paints).indexOf(p.finish)
  // Use the same per-vertex byte for finish and a 5 cm quantization of
  // the actual gallery offset. Their wall breaks are material only.
  const band=p.gallery?Math.max(1,Math.min(31,Math.round((p.gallery.y-p.base-2.1)/.05)+1)):0
  return tone+8*band
}

// Restrict the timber finish to the single full-width foundation of the
// west hall. The door aprons and any stepped footings stay concrete.
function gymSlab(p:SchoolPart,b:CampHallBox){
  const r=p.roof
  return p.id==='west-teaching-wing'&&b.kind==='foundation'&&Math.abs(b.y+b.h*.5-p.base)<.001&&
    b.x===r.x&&b.z===r.z&&b.w===r.w&&b.d===r.d
}

function material(site:SchoolBatch,light:Sun,stone:T.Texture,grit:T.Texture){
  const b=site.schoolParts.find(p=>p.basin)?.basin
  const gym=site.schoolParts.find(p=>p.id==='west-teaching-wing')?.roof
  const pool=b?extent(b.interior):{x:0,z:0,w:0,d:0}
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,...light,stone:{value:stone},grit:{value:grit},
      courtCentre:{value:new T.Vector2((gym?.x??0)+.4,gym?.z??0)},
      basinRect:{value:new T.Vector4(pool.x,pool.z,pool.w*.5,pool.d*.5)},
      basinHeights:{value:new T.Vector2(b?.bed??0,b?.deck??0)}},
    vertexShader:`
      attribute float surface,datum,style;
      varying float finish,level,castStyle;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;castStyle=style;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      uniform vec4 basinRect;
      uniform vec2 basinHeights,courtCentre;
      varying float finish,level,castStyle;
      varying vec3 world,face,tint;
      float seam(vec2 p,float w){
        vec2 d=abs(fract(p+.5)-.5);
        float px=length(fwidth(p));
        return (1.-smoothstep(w*.48,w+.22*min(.14,px),min(d.x,d.y)))*(1.-smoothstep(.085,.48,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 groundUV=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 sideUV=vec2(abs(n.x)>.55?groundUV.y:groundUV.x,height);
        vec2 uv=abs(n.y)>.52?groundUV:sideUV;
        float facadeTone=mod(castStyle,8.);
        float galleryCode=floor(castStyle*.125);
        float coarseGrain=texture2D(grit,uv*vec2(.075,.091)+vec2(facadeTone*.27,.35)).g;
        vec3 granule=texture2D(stone,uv*.352).rgb;
        float noiseValue=smoothstep(.042,.218,granule.g*.78+coarseGrain*.63);
        float pitted=smoothstep(.105,.266,granule.r*.81+coarseGrain*.72);
        vec3 pigment=tint;
        bool annex=facadeTone>4.5;
        vec2 basinRelative=world.xz-basinRect.xy;
        if(finish<.5){
          vec2 brick=sideUV*vec2(2.60,5.64);
          brick.x+=.5*mod(floor(brick.y),2.);
          float fired=facadeTone>.48&&facadeTone<1.5?1.:facadeTone>3.5?.95:0.;
          float bandY=2.1+(galleryCode-1.)*.05;
          float relief=galleryCode>.5?mod(height+.06,bandY):height+.06;
          float spandrel=1.-smoothstep(.79,1.12,relief);
          float pierBrick=max(.89*fired,.83*spandrel)*(1.-abs(n.y));
          pigment=mix(pigment,tint*vec3(.62,.55,.47),pierBrick*.62);
          pigment=mix(pigment,vec3(.256,.228,.178),pierBrick*.36*seam(brick,.035));
          float damp=(1.-smoothstep(.07,.52,height))*(.54+.46*coarseGrain);
          pigment=mix(pigment,pigment*vec3(.56,.65,.56),.64*damp);
          float streak=texture2D(grit,sideUV*vec2(.522,.062)+vec2(.17,facadeTone*.37)).g;
          if(galleryCode>.5&&abs(n.y)<.5){
            // True split-level houses show a real spandrel/riser course
            // without adding storeys or painting a fake opening.
            float split=1.-smoothstep(.044,.099,abs(height-bandY));
            float strips=abs(fract(sideUV.x*.307+.5)-.5);
            float pilaster=1.-smoothstep(.025,.063,strips);
            float rise=smoothstep(bandY+.18,bandY+.71,height);
            pigment=mix(pigment,pigment*vec3(.64,.69,.65),.79*split);
            pigment*=1.+rise*(.19-.26*pilaster);
          }
          pigment*=.96-.24*smoothstep(.196,.32,streak)*smoothstep(.14,.80,height);
          if(annex&&dot(n.xz,basinRelative)<-.12){
            // Stained masonry below the old paint line and a dark
            // teal-gray color wash only on inward-facing surfaces.
            float upperPaint=smoothstep(1.05,1.68,height+coarseGrain*.38);
            vec3 plaster=mix(vec3(.304,.286,.244),vec3(.414,.401,.341),noiseValue);
            vec3 oldPaint=mix(vec3(.074,.173,.158),vec3(.144,.259,.219),noiseValue);
            float flake=smoothstep(.197,.306,granule.r*.48+.66*coarseGrain);
            pigment=mix(plaster,oldPaint,upperPaint*(.91-.37*flake));
            pigment*=1.-.34*smoothstep(.165,.306,streak);
          }else if(annex&&abs(n.y)<.45){
            // Light muted green for the detached hall, not the teaching
            // block's masonry. Concrete remains visible at the plinth.
            vec3 mint=mix(vec3(.227,.290,.231),vec3(.437,.490,.382),noiseValue);
            vec3 plinth=mix(vec3(.177,.172,.153),vec3(.276,.279,.231),noiseValue);
            pigment=mix(plinth,mint,smoothstep(.49,.72,height))*(1.-.24*damp);
          }
        }else if(finish<1.5){
          if(n.y>.5)pigment*=.91-.25*seam(groundUV*vec2(1.33,1.33),.027);
          else if(n.y<-.5)pigment*=1.16;
        }else if(finish<2.5){
          if(n.y>.47){
            vec2 membrane=groundUV*vec2(.24,.48);
            membrane.x+=.5*mod(floor(membrane.y),2.);
            float worn=smoothstep(.119,.269,.68*coarseGrain+.49*granule.g);
            float wetBlack=smoothstep(.203,.295,coarseGrain+.32*granule.r);
            pigment=mix(pigment,pigment*vec3(.78,.87,.77),.68*worn);
            pigment*=1.-.30*seam(membrane,.023)-.26*wetBlack;
          }else if(n.y<-.47){
            pigment=vec3(.365,.381,.340);
            if(annex){
              // Draw the recess rhythm in the same ceiling surface;
              // no extra overhead occluder or additional draw.
              vec2 ribUV=basinRelative*vec2(.373,.54);
              float beams=1.-smoothstep(.024,.052,abs(fract(ribUV.x+.5)-.5));
              float slats=1.-smoothstep(.006,.019,abs(fract(ribUV.y)-.5));
              float textureReach=1.-smoothstep(.075,.42,length(fwidth(ribUV)));
              pigment=mix(vec3(.195,.219,.215),vec3(.089,.108,.106),textureReach*max(beams,.57*slats));
            }
          }
        }else if(finish>8.5){
          if(n.y>.5){
            // Painted practice half-court, offset from the stepped west edge.
            // Reuse the masonry grain for worn varnish and flecks in the paint.
            vec2 q=world.xz-courtCentre;
            vec2 boards=q*vec2(5.4,.416);
            float row=floor(boards.x);
            boards.y+=fract(row*.38197);
            float grain=.5+.5*cos(boards.x*6.283+noiseValue*1.8);
            float age=smoothstep(.104,.293,coarseGrain*.85+granule.r*.6);
            vec3 wood=mix(vec3(.192,.090,.049),vec3(.399,.217,.114),.68*noiseValue+.32*grain);
            wood*=1.-.29*seam(boards,.043)-.19*age;
            float x=abs(q.x),z=q.y+11.; // from north baseline towards midcourt
            float boundary=abs(max(x-3.8,abs(z-6.5)-6.5));
            float key=abs(max(x-1.66,abs(z-2.35)-2.35));
            float ring=abs(length(vec2(x,z-4.7))-1.34);
            float halfRing=max(z-13.,abs(length(vec2(x,z-13.))-1.44));
            float stroke=min(min(key,boundary),min(ring,halfRing));
            float aa=max(.004,length(fwidth(q))*.56);
            float paintLine=(1.-smoothstep(.042-aa,.042+aa,stroke))*min(1.,.06/aa);
            pigment=mix(wood,vec3(.777,.709,.536),paintLine*(.95-.42*age));
          }
        }else if(finish>4.5){
          bool floorTile=finish<5.5,innerRim=finish<6.5;
          vec2 bedUV=world.xz-basinRect.xy;
          float inner=max(abs(bedUV.x)-basinRect.z,abs(bedUV.y)-basinRect.w);
          vec2 ceramic=(abs(n.y)>.5?bedUV:sideUV)*vec2(1.96,1.96);
          float grout=seam(ceramic,.038);
          vec3 ivory=mix(vec3(.474,.505,.459),vec3(.654,.641,.562),noiseValue);
          vec3 dullTeal=mix(vec3(.163,.282,.273),vec3(.268,.410,.382),noiseValue);
          vec3 border=mix(vec3(.286,.263,.215),vec3(.441,.397,.317),noiseValue);
          if(floorTile){
            if(n.y>.5&&inner<.018){
              float thinRim=smoothstep(-.81,-.66,inner)*(1.-smoothstep(-.51,-.37,inner));
              float faded=mix(1.,.46,smoothstep(.143,.291,coarseGrain+granule.r*.52));
              float wearDepression=smoothstep(.19,.31,.91*coarseGrain+.22*granule.g);
              pigment=mix(ivory*.71,dullTeal,thinRim*faded)*(.79+.21*wearDepression);
            }else pigment=tint*.81;
          }else if(innerRim){
            if(abs(n.y)<.5&&abs(inner)<.049&&world.y>basinHeights.x-.017&&world.y<basinHeights.y+.015){
              float h=world.y-basinHeights.x;
              float band=smoothstep(.81,.87,h)*(1.-smoothstep(1.10,1.15,h));
              pigment=mix(ivory*.81,dullTeal,.86*band);
            }else if(n.y>.5)pigment=border;
          }else if(finish<7.5){
            pigment=mix(border,ivory*.78,.37);
          }else{
            pigment=mix(ivory*.66,border,.22);
            if(n.y<.5)pigment*=.79;
          }
          pigment=mix(pigment,pigment*vec3(.66,.69,.65),.51*grout);
        }
        float shadow=inShade(world,n),sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.150,.171,.192),vec3(.532,.578,.613),.5+.5*n.y);
        vec3 direct=vec3(1.13,1.031,.88)*sun*(1.-shadow);
        vec3 lit=pigment*(ambient*(1.-.41*shadow)+direct)*(.72+.43*pitted);
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function schoolGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const school=site as SchoolBatch,batch=new Batch(),surface:number[]=[],datum:number[]=[],style:number[]=[]
  let count=0
  function box(b:Box,tint:number,kind:number,base:number,variant:number){
    batch.part(cube,tint,b.x,b.y,b.z,b.w,b.h,b.d)
    count+=cube.index!.count
    while(surface.length<batch.vertexCount){surface.push(kind);datum.push(base);style.push(variant)}
  }
  // Shape and contact are exclusively from the shared model, never from
  // texture coordinates or from the public map approximation.
  for(const [index,p] of school.schoolParts.entries()){
    const [wall,roof,trim,floor]=paints[p.finish],mode=paletteMode(p),basin=p.basin
    const add=(b:Box,t:number,k=3)=>box(b,t,k,p.base,mode)
    for(const b of p.floors){
      const kind=b.kind==='roof'?2:gymSlab(p,b)?GymFloor:basin?.edge.includes(b)?BasinWall:
        basin&&b.kind==='foundation'&&Math.abs(b.y+b.h*.5-basin.bed)<.001?BasinFloor:basin&&b.kind==='floor'?Deck:1
      add(b,b.kind==='roof'?roof:floor,kind)
    }
    for(const b of p.walls){
      if(b.kind!=='rail'){
        add(b,b.kind==='column'?trim:wall,0)
        continue
      }
      // Matte rail open between uprights visually, aligned to the same
      // existing guard bounds. Neither stair entrance is crossed.
      const along=b.w>b.d,len=Math.max(b.w,b.d),n=Math.max(1,Math.ceil(len/1.32))
      add({...b,y:b.y+b.h*.5-.053,h:.106},0x596763)
      add({...b,y:b.y-b.h*.5+.185,h:.045},0x64716a)
      for(let k=0;k<=n;k++){
        const t=(k/n-.5)*(len-.10)
        add({...b,x:b.x+(along?t:0),z:b.z+(along?0:t),w:.085,d:.085},0x4b5d58)
      }
    }
    for(const b of site.sections[index].steps){
      const inBasin=basin&&b.y+b.h*.5<=basin.deck+.001&&b.y-b.h*.5>=basin.bed-.001&&
        basin.steps.some(s=>Math.abs(b.x-s.x)<=s.w*.5+.001&&Math.abs(b.z-s.z)<=s.d*.5+.001)
      add(b,inBasin?0x95866f:floor,inBasin?BasinTread:3)
    }
  }
  const shell=count
  for(const p of school.schoolParts){
    const [wall,,trim]=paints[p.finish],mode=paletteMode(p)
    for(const b of p.walls){
      if(b.kind!=='lintel'&&b.kind!=='sill')continue
      const along=b.w>b.d,span=Math.max(b.w,b.d),thick=Math.min(b.w,b.d)
      if(thick>.45||span>6.0||span<.85)continue
      // A narrow, proud casing on the solid edge only, clear of true
      // doors/windows. No fill pane or invented upper walkable floor.
      const lintel=b.kind==='lintel',h=Math.min(lintel?.071:.061,b.h*.70)
      const y=b.y+(lintel?-1:1)*(b.h*.5-h*.57)
      box({...b,y,h,w:along?span:thick+.059,d:along?thick+.059:span},lintel?trim:wall,3,p.base,mode)
    }
  }
  const mesh=batch.mesh(material(school,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.setAttribute('style',new T.Uint8BufferAttribute(style,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
