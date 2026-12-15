import * as T from 'three'
import {exteriorParadise,exteriorParadiseCourt,exteriorParadiseLayout,exteriorParadiseRoofShape,type CampHallBox,type ParadiseFinish} from '@rift/game'
import {hallBounds,hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {Batch,random,taper} from './scene/geometry.js'
import {capShadow,paintParadise,paradiseFilm,surfaceBound,type ParadiseSurface} from './exteriorParadiseTone.js'

type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

const palmHeight=(b:Box)=>Math.min(b.w,b.d)>1.46?2.91+.48*Math.sin(b.x*3.14+b.z):.49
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

/** Reuse the existing Garden atlas. Stone stays on native terraces;
 * physical ramps, indoor openings and roof contact are shared with the walk. */
export function paradiseSite(model=exteriorParadise()){
  const court=exteriorParadiseCourt(),layout=exteriorParadiseLayout()
  const parts=model.parts,sections=[...parts.map(model=>({model,finish:'timber' as const})),{model:court,finish:'plaster' as const}]
  const shadow=[...parts.flatMap(p=>capShadow(p.roof,exteriorParadiseRoofShape(p.roof))),
    ...court.features.filter(f=>f.id.startsWith('court-bed')).flatMap(p=>palmShade(p.box))]
  const swatch=(tone:ParadiseSurface['tone'],uv:readonly (readonly [number,number])[]):ParadiseSurface=>({
    tone,outline:uv.map(([u,v])=>({x:layout.centre.x+u,z:layout.centre.z+v})),
  })
  // Paving breaks and worn segmented edging are on the existing terrain.
  // Avoid treating the mapped yard and raised houses as one ground slab.
  const edge=[
    swatch('stone-end',[[-77,-22],[-62,-22.4],[-61,-20.5],[-70,-19.5],[-77,-20.2]]),
    swatch('stone-end',[[-74,17.9],[-64.7,18.2],[-62.9,20.4],[-67.4,21.2],[-75.2,20.3]]),
    swatch('stone-end',[[-48.9,-29.8],[-32.3,-30.7],[-33.2,-28.3],[-46.2,-28.0]]),
    swatch('stone-end',[[21,-40.5],[29.5,-40.3],[31.4,-37.2],[21.6,-38.55]]),
    swatch('stone-end',[[56.9,10.4],[66,10.1],[69.8,12.4],[67.5,13.65],[56,12.05]]),
    swatch('stone-end',[[-28.1,44.8],[-19.2,44.9],[-18.1,46.55],[-21.1,47.24],[-28.6,46.55]]),
    swatch('stone-end',[[11.3,72.7],[18.45,72.2],[22.45,73.58],[22.0,75.2],[12,74.6]]),
    swatch('turf',[[-50.6,-25.3],[-46.1,-24.7],[-44.6,-19.7],[-46.9,-16.3],[-51.4,-16.0]]),
    swatch('turf',[[-83.5,3.1],[-79.1,3.9],[-75.6,7.8],[-78.3,13.2],[-85.1,14.2]]),
    swatch('turf',[[-30.8,18.85],[-23.2,18.7],[-19.8,21.0],[-21.7,22.35],[-28.6,23.3],[-31.42,21.24]]),
    swatch('turf',[[25.1,20.3],[32.3,20.1],[34.8,22.4],[32.2,25.4],[29.8,24.4],[27.1,24.6],[23.2,22]]),
    swatch('turf',[[74.9,-28.0],[78.1,-27],[78.4,-19.8],[75.5,-19.1],[72.6,-23.2]]),
    swatch('turf',[[-29.1,62.7],[-24.2,63.7],[-23.6,70.6],[-26.5,72.4],[-30.3,70.0]]),
  ]
  const patches=[...layout.paving,...edge]
  const clearings=[...parts.map(hallBounds),...layout.courtyard.terraces,...court.features.map(f=>f.box)]
  const site=surveySite(sections,patches.map(surfaceBound),clearings,true,shadow,0,undefined,640)
  paintParadise(site,patches)
  site.uniforms.courtyard.value.set(layout.centre.x,layout.centre.z,layout.bounds.w*.5,layout.bounds.d*.5)
  return {...site,bounds:layout.bounds,grade:model.base,rise:model.upper-model.base,resortParts:parts,resortCourt:court,paradiseSurface:true as const}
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

// Follow the real hip lines from the two ridge tips to the eave corners.
// Each scroll is an upright ribbon, never a horizontal shelf above the
// walker's roof. Give it two faces without making the entire site two-sided.
function gableTrim(b:Box,{h,a,c}:ReturnType<typeof exteriorParadiseRoofShape>,courtWing:boolean){
  const points:number[]=[],uv:number[]=[],index:number[]=[]
  const run=(a>0?b.d:b.w)/2
  for(const end of [-1,1]){
    if(courtWing&&end>0)continue // The east edge abuts the taller pavilion.
    for(const side of [-1,1]){
      const start=points.length/3
      for(const t of [0,.16,.63,.84,.94,1]){
        const x=a>0?end*(a+t*(b.w/2-a)):side*run*t
        const z=a>0?side*run*t:end*(c+t*(b.d/2-c))
        const y=h*(1-t),lift=run*(.037+.046*(1-t)**12+.104*t**14)
        const i=points.length/3
        points.push(x,y,z,x,y+lift,z)
        uv.push(t,0,t,1)
        if(i!==start)index.push(i-2,i,i-1,i-1,i,i+1)
      }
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
      attribute float surface,datum;
      varying vec3 world,face,tint;
      varying vec2 blade;
      varying float finish,levelDatum;
      void main(){
        world=position;face=normal;tint=color;blade=uv;finish=surface;levelDatum=datum;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying vec2 blade;
      varying float finish,levelDatum;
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
        vec2 wallP=vec2(world.x+world.z,world.y-levelDatum);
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
        }else if(finish>10.5){
          if(dot(n,delta)<0.)n=-n;
          float px=fwidth(blade.y);
          float bead=1.-smoothstep(.047,.087+px,abs(blade.y-.77));
          paint*=.42+.58*smoothstep(.10,.45,blade.y);
          paint=mix(paint,vec3(.24,.36,.22),bead*(1.-smoothstep(.10,.65,px)));
        }else if(finish<3.5||finish>8.5){
          // Longitudinal half rounds and short, overlapping rows follow
          // the orientation of the actual tilted roof planes.
          vec2 uv=vec2(abs(n.x)>.01?floorP.y:floorP.x,world.y)*vec2(4.4,5.);
          float curl=.5+.5*cos(uv.x*6.2831853);
          float shade=.83+.22*curl-.23*(1.-smoothstep(.018,.16,fract(uv.y)));
          paint*=mix(1.,shade,1.-smoothstep(.10,.70,length(fwidth(uv))));
          float damp=texture2D(plaster,floorP*.104+vec2(.18,.69)).g;
          float moss=smoothstep(.075,.276,damp+.39*grit+.35*stain+.38*max(n.z,0.));
          paint=mix(paint,paint*vec3(.48,.67,.53),.61*moss);
          paint*=.69+.31*smoothstep(.044,.121,blade.y);
          if(finish>9.5){
            // On the eastern gables only, datum is the true eave height.
            // Paint the overlap on the cap: no second plane to flicker or
            // contradict a landing. Soften the narrow joinery at distance.
            float h=wallP.y,px=max(.012,.62*fwidth(h));
            float skirt=1.-smoothstep(.66-px,.66+px,h);
            float weather=smoothstep(.10,.26,damp+.34*grit+.28*stain);
            paint*=mix(vec3(1.),mix(vec3(1.27,.83,.72),vec3(.71,.88,.63),weather),skirt);
            float shadow=1.-smoothstep(.05,.27+px,abs(h-.59));
            float trim=1.-smoothstep(.025,.076+px,abs(h-.715));
            float lip=1.-smoothstep(.063,.121+px,h);
            float visible=1.-smoothstep(.09,.42,px);
            paint*=1.-.63*shadow*visible;
            paint=mix(paint,vec3(.082,.043,.022),.82*visible*max(lip,trim));
          }
          if(finish>8.5){
            // Contrast at the physical end of a steep gabled cap. The
            // pattern stays on the existing roof surface, not a false lip.
            float span=abs(blade.x),pixel=fwidth(span);
            float edge=smoothstep(.935-pixel,.975+pixel,span);
            float lining=(1.-smoothstep(.010,.021+pixel,abs(span-.931)))*(1.-smoothstep(.027,.084,pixel));
            if(finish>9.5){
              paint=mix(paint,vec3(.015,.059,.037),.85*edge);
              paint=mix(paint,vec3(.086,.157,.093),.82*lining);
            }else{
              paint=mix(paint,vec3(.158,.122,.087),.46*edge);
              paint=mix(paint,vec3(.296,.230,.163),.68*lining);
            }
          }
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
        }else if(finish>7.5){
          float rough=texture2D(plaster,p*.58+vec2(.19,.31)).g;
          float lichen=smoothstep(.103,.246,.57*rough+.67*stain+.12);
          paint=mix(paint,paint*vec3(.62,.70,.57),.48*lichen);
          paint*=.74+1.34*rough;
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.31,.254,.216),vec3(.56,.625,.675),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.40*shade)+sun*vec3(1.13,1.04,.89)*(1.-shade));
        if(finish>5.5&&finish<6.5)lit=vec3(1.,.78,.50);
        if(finish>6.5&&finish<7.5){
          // An opaque still ornamental basin: static colors only.
          float sheen=pow(1.-clamp(dot(normalize(delta),n),0.,1.),2.7);
          float silt=smoothstep(.08,.25,texture2D(wood,floorP*.159+.31).r+.43*grit);
          vec3 deep=mix(vec3(.065,.081,.069),vec3(.128,.140,.116),silt);
          lit=mix(deep,vec3(.268,.311,.296),.49*sheen)*(1.-.26*shade);
        }
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

const palette:Record<ParadiseFinish,readonly [number,number,number,number]>={
  'pale-stone':[0xb6b09a,0xb7a98d,0x996d4f,0x604533],
  'red-tile':[0xa7a297,0x9e9b84,0x994e38,0x62432e],
  timber:[0x917961,0x9c8f75,0x845640,0x684f36],
  'dark-stone':[0x9c9e8f,0x858879,0x905c45,0x6a5541],
}

/** A single indexed draw. Actual roof/walker geometry and the small stone
 * court figure survive the far cutoff; lanterns and fine joinery do not. */
export function paradiseGeometry(site:HallSite,light:Sun,plaster:T.Texture,wood=plaster){
  const s=site as ReturnType<typeof paradiseSite>
  const batch=new Batch(),surface:number[]=[],datum:number[]=[],rng=random(9188)
  let count=0
  function mark(finish:number,indices:number,grade:number){
    count+=indices
    while(surface.length<batch.vertexCount){surface.push(finish);datum.push(grade)}
  }
  function box(b:Box,tint:number,finish=0,grade=site.grade){
    batch.box(tint,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(finish,36,grade)
  }
  function mesh(g:T.BufferGeometry,tint:number,x:number,y:number,z:number,w:number,h:number,d:number,
    finish:number,grade:number,rx=0,ry=0,rz=0){
    batch.part(g,tint,x,y,z,w,h,d,rx,ry,rz)
    mark(finish,g.index?.count??g.attributes.position.count,grade)
  }
  const palm=frond(4),fern=frond(2),body=new T.IcosahedronGeometry(.5,1)
  const head=new T.IcosahedronGeometry(.5,0),leg=new T.CylinderGeometry(.39,.50,1,6)
  function foliage(x:number,y:number,z:number,length:number,leaves:number,grade:number){
    const leaf=length>1.5?palm:fern
    for(let i=0;i<leaves;i++){
      const scale=length*(.58+rng()*.53),tilt=.36-i/leaves*1.31
      mesh(leaf,[0x385a36,0x526e35,0x4e6937,0x425d34][i%4],x,y,z,scale,scale,scale,5,grade,
        tilt,i*2.4+rng()*.28,rng()*.65-.3)
    }
  }
  function sculpture(b:CampHallBox){
    const {x,z,w,h,d}=b,base=b.y-b.h*.5
    const primitive=(g:T.BufferGeometry,c:number,u:number,v:number,k:number,a:number,e:number,f:number,angle=0)=>
      mesh(g,c,x+u*w,base+v*h,z+k*d,a*w,e*h,f*d,8,base,0,0,angle)
    // Original stylized elephant silhouette, cut from muted weathered
    // stone. Keep the figure inside its shared decorative envelope.
    box({...b,h:.13,y:base+.065},0x97947d,8,base)
    primitive(body,0xadb2a5,-.135,.734,0,.578,.49,.697)
    for(const u of [-.30,.10])for(const v of [-.25,.25])
      primitive(leg,0x818b7c,u,.306,v,.118,.515,.178,u>0?-.05:.065)
    primitive(head,0xa4ad9d,.225,.711,0,.381,.497,.516)
    for(const v of [-.30,.30]){
      primitive(body,0x9ba593,.15,.689,v,.234,.467,.235,-.19)
      primitive(head,0x718274,.193,.679,v*1.19,.144,.310,.102,-.15)
      primitive(head,0x4d6253,.348,.758,v*.60,.027,.056,.033)
    }
    const points=[[.329,.698],[.438,.552],[.461,.327],[.468,.180],[.494,.220]] as const
    for(let i=1;i<points.length;i++){
      const [u,y]=points[i-1],[v,t]=points[i],dx=(v-u)*w,dy=(t-y)*h,breadth=Math.max(.105,w*(.186-.032*i))
      mesh(leg,0xa2ac9b,x+.5*(u+v)*w,base+.5*(y+t)*h,z,breadth,Math.hypot(dx,dy)+.05,breadth*1.1,8,base,0,0,-Math.atan2(dx,dy))
    }
  }
  for(let i=0;i<s.resortParts.length;i++){
    const p=s.resortParts[i],shade=palette[p.finish],{base}=p
    for(const b of p.floors){
      if(b.kind==='foundation'){box(b,shade[1],2,base);continue}
      if(b.kind==='floor'){box(b,p.gallery?0x8b7154:shade[1],p.gallery?1:2,base);continue}
      if(b.kind==='roof'){
        const crown=exteriorParadiseRoofShape(b)
        box(b,b===p.roof&&crown.h>0?shade[3]:shade[1],b===p.roof&&crown.h>0?1:2,base)
        if(crown.h>0){
          const g=hippedRoof(b,crown,crown.a>0)
          if(p.cap==='gable'){
            const pos=g.attributes.position,uv=g.attributes.uv
            for(let j=0;j<pos.count;j++)uv.setX(j,crown.a>0?2*pos.getX(j)/b.w:2*pos.getZ(j)/b.d)
          }
          const east=p.id==='east-deep-pavilion'||p.id==='east-court-return'||p.id==='east-outside-return'
          const eave=b.y+b.h*.5
          mesh(g,shade[2],b.x,eave,b.z,1,1,1,east?10:p.cap==='gable'?9:3,east?eave:base)
          g.dispose()
          if(east){
            const trim=gableTrim(b,crown,p.id==='east-court-return')
            mesh(trim,0x285744,b.x,eave,b.z,1,1,1,11,eave)
            trim.dispose()
          }
        }
      }
    }
    for(const b of p.walls){
      if(b.kind==='rail'){
        const along=b.w>b.d,length=along?b.w:b.d,n=Math.ceil(length/1.19)
        const stone=!p.gallery
        const color=stone?shade[1]:shade[3],material=stone?0:1
        for(const side of [-1,1])box({...b,y:b.y+side*(b.h/2-.077),h:.154},color,material,base)
        for(let j=0;j<n;j++){
          const u=((j+.5)/n-.5)*length
          box({x:b.x+(along?u:0),z:b.z+(along?0:u),y:b.y,w:along?.115:b.w*.81,
            d:along?b.d*.81:.115,h:b.h-.302},color,material,base)
        }
      }else if(b.kind==='column'){
        const timber=b.y+b.h*.5>base+.31&&p.finish!=='pale-stone'&&p.finish!=='dark-stone'
        box(b,timber?shade[3]:shade[1],timber?1:0,base)
      }else if(b.kind==='lintel')box(b,shade[p.finish==='pale-stone'?1:3],p.finish==='pale-stone'?0:1,base)
      else box(b,b.kind==='partition'?shade[1]:shade[0],p.finish==='timber'?1:4,base)
    }
    for(const b of s.sections[i].steps)box(b,b.y+b.h*.5>base+.16&&p.gallery?0x8d6c4b:shade[1],
      b.y+b.h*.5>base+.16&&p.gallery?1:0,base)
  }
  const court=s.resortCourt
  const figures=new Map(court.features.map(f=>[f.box,f]))
  for(const b of [...court.floors,...court.walls]){
    const f=figures.get(b)
    if(f?.id==='plinth-ornament'){sculpture(b);continue}
    box(b,f?.id==='raised-court-plinth'?0xb5ac94:f?.id.startsWith('court-bed')?0xa2977d:0xaca48e,0,b.y-b.h*.5)
    if(f?.id.startsWith('court-bed')){
      const y=b.y+b.h*.5,h=palmHeight(b)
      mesh(taper,0x7f7056,b.x,y+h*.5,b.z,.30,h,.30,1,y,0,rng())
      foliage(b.x,y+h,b.z,2.47,11,y)
    }
  }
  if(court.basin){
    const pool=paradiseFilm(court.basin.interior,court.basin.water)
    mesh(pool,0x768d75,0,0,0,1,1,1,7,court.basin.bed);pool.dispose()
  }
  const shell=count
  for(const p of s.resortParts){
    const tone=palette[p.finish],{base}=p,r=p.roof,shape=exteriorParadiseRoofShape(r)
    for(const b of p.walls){
      if(b.kind==='column'&&b.y-b.h*.5>=base-.04){
        const lower=b.y-b.h*.5,high=b.y+b.h*.5
        box({...b,y:lower+.19,h:.38,w:b.w+.13,d:b.d+.13},tone[1],0,base)
        box({...b,y:high-.14,h:.28,w:b.w+.075,d:b.d+.075},tone[3],1,base)
      }else if(b.kind==='lintel'&&Math.max(b.w,b.d)<5.4){
        const x=b.w>b.d,y=b.y-b.h*.5
        box({...b,y:y+.051,h:.103,w:b.w+(x?0:.064),d:b.d+(x?.064:0)},tone[3],1,base)
      }
    }
    if(shape.h>0){
      // A thin attached fascia sits below the shared roof-edge plane.
      // Long ridge outlines remain geometry, not a standable raised decal.
      const y=r.y+r.h*.5-.085
      for(const q of [-1,1]){
        box({...r,x:r.x+q*(r.w*.5-.048),w:.109,y,h:.158},tone[1],0,base)
        box({...r,z:r.z+q*(r.d*.5-.048),d:.109,y,h:.158},tone[1],0,base)
      }
    }
  }
  for(const {id,box:b} of court.features){
    if(!id.startsWith('court-bed'))continue
    const y=b.y+b.h*.5
    for(let j=0;j<3;j++){
      const theta=2.4*j+.3
      foliage(b.x+Math.cos(theta)*b.w*.20,y,b.z+Math.sin(theta)*b.d*.25,.65,5,y)
    }
  }
  for(const g of [palm,fern,body,head,leg])g.dispose()
  const view=batch.mesh(resortMaterial(site,light,plaster,wood))
  view.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  view.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  view.geometry.computeBoundingSphere()
  return {mesh:view,shell}
}
