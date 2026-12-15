import * as T from 'three'
import {exteriorPrison,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {Batch,cube} from './scene/geometry.js'

type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}
type Box=Pick<CampHallBox,'x'|'y'|'z'|'w'|'h'|'d'>

export function prisonSite(walk=exteriorPrison()){
  const parts=walk.buildings.map((b,i)=>({
    model:i===0?{...b,walls:[...b.walls,...walk.benches]}:b,finish:'plaster' as const
  }))
  const site=surveySite(parts,walk.paving,walk.clearings,true,[],walk.buildings[0].base-.8)
  // The activity pad is only paint on the existing heightfield.
  return {...site,activity:walk.activity}
}

function pavilionMaterial(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{...site.uniforms,stone:{value:stone},grit:{value:grit},density:light.density,fogTint:light.fogTint,
      grade:{value:site.grade}},
    vertexShader:`
      attribute float surface;
      varying vec3 world,face,tint;
      varying float finish;
      void main(){
        world=position;face=normal;tint=color;finish=surface;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:hallShadow+`
      varying vec3 world,face,tint;
      varying float finish;
      uniform sampler2D stone,grit;
      uniform float density,grade;
      uniform vec3 fogTint;
      float join(float q){
        float spread=fwidth(q);
        return (1.-smoothstep(.012,.027+.23*spread,abs(fract(q+.5)-.5)))*(1.-smoothstep(.10,.57,spread));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float y=world.y-grade;
        vec2 side=vec2(abs(n.x)>abs(n.z)?at.y:at.x,y);
        vec2 uv=abs(n.y)>.63?at:side;
        float dust=texture2D(grit,uv*.42).g;
        float aggregate=texture2D(stone,uv*.40).r;
        float drips=texture2D(stone,uv*vec2(.48,.091)).g;
        float damp=texture2D(stone,uv*.10+vec2(.31,.61)).r;
        vec3 paint=tint*clamp(.66+1.72*aggregate+1.06*dust,.57,1.32);
        if(finish<.5){
          // Mineral flecks, streaks and a weathered lower band, not tiled grime.
          float lower=1.-smoothstep(.66,.73,y+.31*damp+.16*dust);
          float remains=1.-.63*smoothstep(.13,.25,aggregate+.62*drips);
          vec3 oldPaint=vec3(.160,.219,.199)*(.70+1.11*aggregate+.67*dust);
          paint=mix(paint,oldPaint,.63*lower*remains);
          float streak=smoothstep(.068,.22,drips+.33*damp);
          paint*=1.-.20*streak-.19*(1.-smoothstep(.036,.51,y+.36*damp));
          paint*=1.-.13*max(join(side.x*.49),join(side.y*.56));
        }else if(finish<1.5){
          // Gray aggregate and distinct, very fine joints on floors and steps.
          paint*=.78+.28*smoothstep(.025,.247,aggregate+.45*dust);
          if(n.y>.61)paint*=1.-.19*max(join(at.x*.82),join(at.y*.64));
        }else if(finish<2.5){
          vec2 seams=at*vec2(.42,.77);
          seams.x+=.5*mod(floor(seams.y),2.);
          paint*=.80+.29*smoothstep(.04,.23,damp+.40*dust);
          if(n.y>.57)paint*=1.-.22*max(join(seams.x),join(seams.y));
          else if(n.y<-.57)paint*=.60;
        }else{
          paint*=.85+.19*smoothstep(.079,.27,drips+.54*damp);
        }
        float shade=inShade(world,n),direct=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.26,.28,.28),vec3(.66,.65,.62),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.49*shade)+direct*vec3(1.18,1.09,.93)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function prisonGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const walk=exteriorPrison(),batch=new Batch(),surface:number[]=[]
  let count=0
  const box=(b:Box,coat:number,mode:number)=>{
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    count+=cube.index!.count
    while(surface.length<batch.vertexCount)surface.push(mode)
  }
  const props=new Set(walk.benches)
  for(const [i,b] of walk.buildings.entries()){
    const {model,steps}=site.sections[i]
    const roof=b.roof.y+b.roof.h*.5
    for(const q of model.floors){
      if(q.kind==='roof')box(q,0x8b8680,2)
      else if(q.kind==='foundation')box(q,0xaaa494,1)
      else box(q,0xaea99d,1)
    }
    for(const q of model.walls){
      if(props.has(q))box(q,q.kind==='sill'?0x897860:0x888578,3)
      else if(q.y-q.h*.5>=roof-.02)box(q,0xa49b8e,1)
      else if(q.kind==='partition'||q.kind==='lintel'&&Math.min(q.w,q.d)<.20)box(q,0xb8b5aa,1)
      else if(q.kind==='sill'&&Math.min(q.w,q.d)>.54)box(q,0x9a9387,1)
      else box(q,0xb6aa9d,0)
    }
    for(const t of steps){
      // Keep traversable top heights identical; extend only the exterior
      // toe down into grade so the visual treads don't appear suspended.
      const edge=t.y+t.h*.5<=b.base+.001
      box(edge?{...t,y:t.y-.085,h:t.h+.17}:t,0xa6a293,1)
    }
  }
  const shell=count
  for(const [i,b] of walk.buildings.entries()){
    const r=b.roof
    // A near-only fascia recessed into the shared flat slab, never a new
    // ledge or roof support. It's trimmed sparse enough for close framing.
    box({...r,y:r.y-.032,h:.078,w:r.w+.052,d:r.d+.052},0x827e75,3)
    for(const q of site.sections[i].model.walls){
      if(q.kind!=='lintel'||Math.min(q.w,q.d)<.20)continue
      const along=q.w>q.d,depth=Math.min(q.w,q.d),span=Math.max(q.w,q.d)
      const sill=site.sections[i].model.walls.find(v=>v.kind==='sill'&&v.x===q.x&&v.z===q.z&&
        Math.abs(v.y-v.h*.5-b.base)<.012)
      if(!sill)continue // frame only windows and keep all three open entries
      const y=sill.y+sill.h*.5-.039
      box({x:q.x,y,z:q.z,w:along?span+.075:depth+.084,h:.078,d:along?depth+.084:span+.075},0xaaa79b,1)
    }
  }
  const mesh=batch.mesh(pavilionMaterial(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
