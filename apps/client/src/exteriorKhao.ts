import * as T from 'three'
import {exteriorKhao,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {hippedRoof} from './exteriorHip.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Village=ReturnType<typeof exteriorKhao>

function slopeShade({roof:b,pitch}:Village['buildings'][number]):Box[]{
  if(!pitch)return []
  const {h,a,c}=pitch,count=10
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count
    return {x:b.x,z:b.z,y:b.y+b.h/2+h*t,w:b.w*(1-t)+2*a*t,d:b.d*(1-t)+2*c*t,h:h/count}
  })
}

export function khaoSite(village=exteriorKhao()){
  const models=village.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  const site=surveySite(models,village.paving,village.clearings,true,village.buildings.flatMap(slopeShade),0)
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,step=sunStep.value
  // Blend the track's compacted centre into grass. The low bank retains
  // its original grade; the shadow channel is not modified.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=ox+(i+.5)*step,z=oz+(j+.5)*step
    const a=x+.73*Math.sin(z*.39+x*.26)+.34*Math.sin(z*.81-x*1.37)
    const b=z+.82*Math.sin(x*.62-z*.137)+.46*Math.sin(x*.76+z*1.29)
    let rim=Infinity
    for(const p of village.paving){
      const dx=Math.abs(a-p.x)-p.w*.5,dz=Math.abs(b-p.z)-p.d*.5
      if(dx>3.8||dz>3.8)continue
      rim=Math.min(rim,Math.hypot(Math.max(dx,0),Math.max(dz,0))+Math.min(0,Math.max(dx,dz)))
    }
    const f=Math.max(0,Math.min(1,(3.2-rim)/3.9))
    data[2*(j*n+i)+1]=Math.round(255*f*f*(3-2*f))
  }
  return site
}

function coastMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint},
    vertexShader:`
      attribute float surface,datum;
      varying float finish,level;
      varying vec3 world,face,tint;
      void main(){
        world=position;face=normal;tint=color;finish=surface;level=datum;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying float finish,level;
      varying vec3 world,face,tint;
      uniform sampler2D stone,grit;
      uniform float density;
      uniform vec3 fogTint;
      float joinery(float x,float w){
        float px=fwidth(x);
        return (1.-smoothstep(w*.29,w+.41*px,abs(fract(x+.5)-.5)))*(1.-smoothstep(.10,.56,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float height=world.y-level;
        vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,height);
        vec2 uv=abs(n.y)>.65?at:side;
        float gritTint=texture2D(grit,uv*.39).r;
        float rock=texture2D(stone,uv*.23).g;
        float marks=texture2D(stone,uv*vec2(.31,.07)).r;
        vec3 paint=tint*clamp(.54+1.98*rock+1.18*gritTint,.53,1.32);
        if(finish<.5){
          float salt=1.-smoothstep(.07,.89,height+.86*marks);
          paint=mix(paint,paint*vec3(.55,.60,.53),salt*.75);
          paint*=1.-.27*max(joinery(uv.x*.82,.023),joinery(uv.y*1.13,.024));
        }else if(finish<1.5){
          // Damp silver-grey planks with genuinely different board tones.
          float axis=uv.x*5.81,row=floor(axis);
          float plank=fract(sin(row*1.16+floor(uv.y*.44)*8.83)*41.33);
          float fibres=texture2D(grit,vec2(uv.x*1.75,uv.y*.08)).r;
          paint*=.73+.54*fibres+.22*plank*(1.-smoothstep(.124,.51,fwidth(axis)));
          paint*=1.-.55*joinery(axis,.048);
          paint*=.68+.32*smoothstep(.06,1.22,height+.71*marks);
        }else if(finish<2.5){
          vec2 sheet=abs(n.x)>abs(n.z)?at.yx:at;
          float rib=sheet.x*5.45,fold=.5+.5*cos(rib*6.283185);
          paint*=.85+.29*smoothstep(.12,.90,fold)*(1.-smoothstep(.07,.48,fwidth(rib)));
          paint*=1.-.25*joinery(sheet.x*.85,.024)-.20*joinery(sheet.y*.52,.028);
          paint=mix(paint,vec3(.211,.126,.077),.53*smoothstep(.097,.197,marks+.52*rock));
          if(n.y<-.61)paint*=.46;
        }else if(finish<3.5){
          vec2 board=at*vec2(.47,5.27);
          board.x+=.43*floor(board.y);
          if(n.y>.60)paint*=1.-.43*max(joinery(board.x,.047),joinery(board.y,.071));
          if(n.y<-.61)paint*=.59;
        }else{
          paint=mix(paint,vec3(.191,.109,.059),.31*smoothstep(.06,.20,marks+.43*rock));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.234,.277,.298),vec3(.64,.648,.588),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.54*shade)+sun*vec3(1.225,1.091,.907)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function khaoGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const {buildings}=exteriorKhao(),batch=new Batch(),surface:number[]=[],datum:number[]=[]
  let level=0,count=0
  function mark(mode:number,len:number){
    count+=len
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  function box(b:Box,coat:number,mode=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    mark(mode,cube.index!.count)
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=buildings[i],timber=b.finish==='tide-timber',r=b.roof
    const base=timber?0x8c795c:0xa7a491
    const wall=timber?0x828275:0xa2ad9d
    const roofing=timber?0x7c7267:0x848986
    level=b.base
    for(const f of model.floors){
      if(f.kind==='roof'){
        box(f,timber?0x696150:0x8d8c7f,f===r?0:2)
        if(f===r&&b.pitch){
          const hip=hippedRoof(f,b.pitch)
          batch.part(hip,roofing,f.x,f.y+f.h/2,f.z)
          mark(2,hip.attributes.position.count)
          hip.dispose()
        }
      }else if(f.kind==='floor'&&timber)box(f,0x9d8567,3)
      else box(f,base)
    }
    for(const w of model.walls){
      if(w.kind==='rail')box(w,timber?0x5b5544:0x6c7367,4)
      else if(w.kind==='column')box(w,timber?0x6f6654:0x8a8778,timber?1:0)
      else if(w.kind==='sill'&&Math.min(w.w,w.d)>.56)box(w,0x8c7761,timber?3:0)
      else if(w.kind==='partition')box(w,timber?0x988b70:0x9c9b8f,timber?1:0)
      else box(w,wall,timber?1:0)
    }
    for(const t of steps){
      // Raised timber steps must remain open below, not become filled
      // boxes that would visually seal the walk-under space.
      const tread=timber?{...t,h:.095,y:t.y+t.h/2-.0475}:t.y+t.h/2<=level+1e-5?{...t,y:t.y-.1,h:t.h+.2}:t
      box(tread,timber?0x9f8b6d:0xaca48e,timber?3:0)
    }
  }
  const shell=count
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=buildings[i],timber=b.finish==='tide-timber',r=b.roof
    const trim=timber?0x54584d:0x61746a
    level=b.base
    box({...r,w:r.w+.077,d:r.d+.077,h:.115,y:r.y-.033},trim,4)
    for(const q of model.walls){
      if(q.kind==='column'&&timber){
        box({...q,h:.137,y:q.y+q.h*.5-.086,w:q.w+.072,d:q.d+.072},0x585743,4)
        continue
      }
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.2)continue
      const across=q.w>q.d,span=Math.max(q.w,q.d),thick=Math.min(q.w,q.d),head=q.y-q.h/2
      const sill=model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&Math.abs(v.y-v.h/2-level)<.01)
      const foot=level+(sill?.h??0),h=head-foot
      if(h<.35||h>3.90)continue
      function rim(u:number,y:number,w:number,h:number,d:number,coat=trim){
        box({x:q.x+(across?u:0),z:q.z+(across?0:u),w:across?w:d,d:across?d:w,y,h},coat,4)
      }
      rim(0,head+.052,span+.176,.104,thick+.098)
      if(sill)rim(0,foot-.059,span+.24,.118,thick+.176,timber?0x777465:0x9b9e8c)
      for(const side of [-1,1])rim(side*(span/2+.047),(head+foot)/2,.094,h,thick+.085)
    }
    if(timber){
      for(const s of model.stairs){
        const along=s.up.endsWith('x'),dir=s.up.startsWith('-')?-1:1
        const run=along?s.w:s.d,rise=s.high-s.low,len=Math.hypot(run,rise)
        const tilt=Math.atan2(dir*rise,run)
        const off=(along?s.d:s.w)*.37
        for(const k of [-1,1]){
          // Two slender stringers support the open-riser boards. They're
          // inside the existing stair's width and below its walking face.
          batch.box(0x645644,s.x+(along?0:k*off),(s.high+s.low)*.5-.15,s.z+(along?k*off:0),
            along?len:.16,.192,along?.16:len,along?0:-tilt,0,along?tilt:0)
          mark(4,cube.index!.count)
        }
      }
      // Set the noses over the boards rather than narrowing the stair.
      for(const t of steps){
        box({...t,h:.034,y:t.y+t.h*.5-.035,
          w:t.w>=t.d?t.w-.09:t.w*.61,d:t.d>=t.w?t.d-.09:t.d*.61},0xaf9b7c,3)
      }
    }
  }
  const mesh=batch.mesh(coastMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
