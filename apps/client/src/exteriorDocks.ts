import * as T from 'three'
import {exteriorDocks,type CampHallBox} from '@rift/game'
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

export function docksSite(model=exteriorDocks()){
  const harbor={...model,walls:model.walls.flatMap(dockRail)}
  return surveySite([{model:harbor,finish:'rust'}],model.paving,model.clearings)
}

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

/** Single streamable draw. The physical footprint of each deck, stair,
 * roof and pile comes from the walker, never from a filled-in shoreline. */
export function docksGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const batch=new Batch(),surface:number[]=[]
  const {walls,floors}=site.hall,steps=site.sections[0].steps
  function mark(finish:number){
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  function add(b:Block,color:number,finish=5,rz=0){
    batch.box(color,b.x,b.y,b.z,b.w,b.h,b.d,0,0,rz)
    mark(finish)
  }
  const iron=0x344046,red=0xb34226,ochre=0xe3ac44
  for(const b of floors){
    if(b.kind==='foundation')add(b,0x9d978b,0)
    if(b.kind==='floor')add(b,0x89745c,b.w>b.d?1:2)
    if(b.kind==='roof')add(b,b.w>6?0x375965:0x964634,3)
  }
  let crate=0
  for(const b of walls){
    if(b.kind==='rail')add(b,b.h<.12?ochre:iron)
    if(b.kind==='column')add(b,b.h<1?iron:0x68655a,0)
    if(b.kind==='partition'||b.kind==='sill')add(b,[0x456b82,0xa24b32,0xb89858][crate++%3],3)
    if(b.kind==='wall'||b.kind==='lintel')add(b,b.y+b.h/2>site.grade+3?0x477587:0xe1c8a1,3)
  }
  let offset=0
  for(const s of site.hall.stairs){
    const count=Math.ceil((s.high-s.low)/.18)
    const paved=s.low>site.grade-.5
    for(const b of steps.slice(offset,offset+count))
      add(b,paved?0xa09e92:0x887459,paved?0:b.d>b.w?1:2)
    offset+=count
  }
  const shell=batch.vertexCount/cube.attributes.position.count*cube.index!.count

  // Breaking up the shed front, the frames stop at the door edges.
  for(const b of walls){
    const top=b.y+b.h/2,low=b.y-b.h/2
    if(b.kind==='wall'){
      const alongX=b.w>b.d,length=Math.max(b.w,b.d)
      add({...b,y:low+.23,h:.46,w:b.w+(alongX?0:.042),d:b.d+(alongX?.042:0)},0x4c4d45,0)
      const count=Math.ceil(length/3.5)
      for(let i=0;i<=count;i++){
        const t=(i/count-.5)*(length-.16)
        add({...b,x:b.x+(alongX?t:0),z:b.z+(alongX?0:t),w:alongX?.13:.39,d:alongX?.39:.13},iron)
      }
      if(b.d>3){
        // High louvres on the side panels; the dark backing is solid.
        for(const side of [-1,1]){
          const z=b.z+side*b.d*.24,width=b.d*.27,y=top-.82
          add({x:b.x,y,z,w:b.w+.07,h:.57,d:width+.1},iron)
          for(let i=-1;i<=1;i++)
            add({x:b.x,y:y+i*.142,z,w:b.w+.137,h:.067,d:width},0x9ca499)
        }
      }
      if(b.w>4){
        for(const sign of [-1,1]){
          const w=b.w*.45,h=b.h-.91
          add({...b,x:b.x+sign*w*.5,y:b.y+.18,w:Math.hypot(w,h),h:.14,d:.305},red,5,sign*Math.atan2(h,w))
        }
      }
    }
    if(b.kind==='lintel'){
      add({...b,y:low+.096,h:.19,d:b.d+.102},ochre,4)
      if(b.h>1){
        // Roller housing and track above the open loading bay.
        add({...b,y:low+.37,h:.26,d:b.d+.26},iron)
        for(let i=0;i<4;i++)add({...b,y:low+.268+i*.063,h:.033,d:b.d+.287},0x919c99)
      }
      for(const sign of [-1,1]){
        const x=b.x+sign*(b.w*.5+.079)
        add({...b,x,y:site.grade+.51,w:.146,h:1.02,d:b.d+.207},ochre,4)
      }
    }
    if(b.kind==='partition'||b.kind==='sill'){
      for(const sign of [-1,1]){
        add({...b,y:b.y+sign*(b.h*.5-.051),w:b.w+.035,d:b.d+.04,h:.085},iron)
        add({...b,x:b.x+sign*(b.w*.5-.15),h:b.h-.033,w:.086,d:b.d+.06},0xc5b48e)
      }
    }
    if(b.kind==='column'){
      if(b.h<1){
        add({...b,y:top-.084,h:.084,w:b.w+.074,d:b.d+.074},ochre)
        add({...b,y:low+.051,h:.098,w:b.w+.14,d:b.d+.14},iron)
      }else if(top>1){
        add({...b,y:top-.207,h:.22,w:b.w+.083,d:b.d+.083},iron)
      }
    }
  }
  for(const b of steps){
    const alongX=b.w>b.d,cap={...b,y:b.y+b.h/2-.067,h:.076}
    if(b.h>.12)add({...cap,w:b.w+(alongX?0:.012),d:b.d+(alongX?.012:0)},ochre)
  }
  const fender=new T.TorusGeometry(.34,.115,5,14)
  for(const b of floors){
    if(b.kind!=='floor')continue
    const alongX=b.w>b.d,h=b.y+b.h/2
    for(const side of [-1,1]){
      add({...b,x:b.x+(alongX?0:side*(b.w/2-.13)),z:b.z+(alongX?side*(b.d/2-.13):0),
        y:h-.382,w:alongX?b.w:.24,d:alongX?.24:b.d,h:.215},0x534736)
    }
    const length=alongX?b.w:b.d,count=Math.ceil(length/7)
    const out=alongX&&b.z<site.bounds.z?-1:1
    for(let i=0;i<count;i++){
      const offset=((i+.5)/count-.5)*length
      const x=b.x+(alongX?offset:b.w/2+.12),z=b.z+(alongX?out*(b.d/2+.12):offset)
      if(site.hall.stairs.some(s=>Math.abs(x-s.x)<s.w/2+.6&&Math.abs(z-s.z)<s.d/2+.6))continue
      batch.part(fender,0x282b29,x,h-.49,z,1,1,1,0,alongX?0:Math.PI/2)
      mark(5)
      add({x,y:h-.115,z,w:.055,h:.26,d:.055},0x96795a)
    }
  }
  fender.dispose()
  const mesh=batch.mesh(dockMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
