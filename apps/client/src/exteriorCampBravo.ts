import * as T from 'three'
import {exteriorCampBravo,type CampHallBox} from '@rift/game'
import {hallShadow,surveySite,type HallSite} from './exteriorHall.js'
import {dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Light={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

export function campBravoSite(camp=exteriorCampBravo()){
  const parts=camp.buildings.map(b=>({model:{...b,walls:b.walls.flatMap(dockRail)},finish:'plaster' as const}))
  // Elevations are local to this ridge. A short depth range lets the
  // balcony and open stairwell cast detailed shadows on the lower gallery.
  return surveySite(parts,camp.paving,camp.clearings,true)
}

function concrete(site:HallSite,light:Light,stone:T.Texture,grit:T.Texture){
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
      float seam(float v,float size){
        float px=fwidth(v);
        return (1.-smoothstep(.0,size+.32*px,abs(fract(v+.5)-.5)))*(1.-smoothstep(.07,.53,px));
      }
      void main(){
        vec3 n=normalize(face),delta=cameraPosition-world;
        vec2 at=world.xz-courtyard.xy;
        float h=world.y-level;
        vec2 p=abs(n.y)>.5?at:vec2(abs(n.x)>.5?at.y:at.x,h);
        float stoneGrain=texture2D(stone,p*.33).g;
        float dust=texture2D(grit,p*.23).r;
        float rain=texture2D(stone,p*vec2(.19,.036)).r;
        vec3 paint=tint*clamp(.56+2.06*stoneGrain+.89*dust,.51,1.33);
        if(finish<.5){
          float damp=1.-smoothstep(.0,.75,h+.72*rain-.15*dust);
          paint=mix(paint,paint*vec3(.56,.563,.49),damp);
          paint*=.81+.19*smoothstep(.02,.14,rain);
          float tie=max(seam(p.x*.43,.012),seam(p.y*.67,.009));
          paint*=1.-.22*tie;
          // Eroded colour wash along the low concrete course.
          float rim=1.-smoothstep(.064,.077,abs(h-.84+.043*stoneGrain));
          paint=mix(paint,vec3(.074,.098,.105),rim*(.59-.66*rain));
        }else if(finish<1.5){
          paint*=1.-.33*max(seam(p.x*.39,.014),seam(p.y*.48,.019));
          if(n.y<-.6)paint*=.66;
        }else if(finish<2.5){
          paint=mix(paint,vec3(.186,.083,.039),.43*smoothstep(.115,.228,rain+.18*dust));
        }else{
          vec2 brick=p*vec2(2.54,6.32);
          brick.x+=.5*mod(floor(brick.y),2.);
          paint=mix(paint,vec3(.27,.25,.216),.42*max(seam(brick.x,.045),seam(brick.y,.064)));
        }
        float shade=inShade(world,n);
        float sun=max(0.,dot(n,normalize(vec3(-.74,1.,-.47))));
        vec3 ambient=mix(vec3(.25,.263,.287),vec3(.622,.642,.624),.5+.5*n.y);
        vec3 lit=paint*(ambient*(1.-.52*shade)+sun*vec3(1.18,1.07,.918)*(1.-shade));
        gl_FragColor=vec4(mix(fogTint,lit,exp(-dot(delta,delta)*density*density)),1.);
        #include <colorspace_fragment>
      }`
  })
}

export function campBravoGeometry(site:HallSite,light:Light,stone:T.Texture,grit=stone){
  const batch=new Batch(),surface:number[]=[],datum:number[]=[],iron=0x435858
  const buildings=exteriorCampBravo().buildings
  let level=0
  function box(b:Box,coat:number,mode=0){
    batch.box(coat,b.x,b.y,b.z,b.w,b.h,b.d)
    while(surface.length<batch.vertexCount){surface.push(mode);datum.push(level)}
  }
  for(const [i,{model,steps}] of site.sections.entries()){
    const b=buildings[i],rose=b.finish==='rose-concrete',aged=b.finish==='weathered-concrete'
    level=b.base
    for(const f of model.floors)box(f,f.kind==='roof'?0x989c94:aged?0xa0927f:0xaba696,1)
    for(const w of model.walls){
      if(w.kind==='rail')box(w,iron,2)
      else if(w.kind==='column')box(w,0x938d7f)
      else if(w.kind==='partition')box(w,0xb6af9f)
      else if(w.kind==='sill'&&Math.min(w.w,w.d)>.5)box(w,0x947761,3)
      else if(w.y>b.roof.y)box(w,0x828575,1)
      else box(w,rose?(b.upper!==undefined&&w.y>b.upper?0xcf8f80:0xb88b7e):aged?0x8d9389:0xabaea6)
    }
    // Embed the exterior risers into the slope but leave the top walking surface intact.
    for(const t of steps){
      const tread=t.y+t.h/2<=level+1e-5?{...t,y:t.y-.09,h:t.h+.18}:t
      box(tread,aged?0x9d8f80:0xafa792,1)
    }
  }
  const shell=batch.vertexCount/cube.attributes.position.count*cube.index!.count
  // Near-only reveals are outside the true apertures. Keep both levels of
  // the gallery distinct, even for stacked windows sharing coordinates.
  for(const [i,{model}] of site.sections.entries()){
    const b=buildings[i],r=b.roof
    level=b.base
    box({...r,w:r.w+.082,d:r.d+.082,h:.117,y:r.y-.048},0x575c57,2)
    for(const t of model.walls){
      if(t.kind!=='lintel'||Math.min(t.w,t.d)<.21)continue
      const across=t.w>t.d,span=Math.max(t.w,t.d),depth=Math.min(t.w,t.d)
      const head=t.y-t.h/2,base=b.upper!==undefined&&head>b.upper?b.upper:b.base
      const sill=model.walls.find(s=>s.kind==='sill'&&s.x===t.x&&s.z===t.z&&Math.abs(s.y-s.h/2-base)<.01)
      const foot=base+(sill?.h??0)
      function rim(u:number,y:number,w:number,h:number,d:number,color=iron){
        box({x:t.x+(across?u:0),z:t.z+(across?0:u),w:across?w:d,d:across?d:w,y,h},color,2)
      }
      rim(0,head+.05,span+.18,.10,depth+.111)
      if(sill)rim(0,foot-.064,span+.263,.128,depth+.22,0x918e80)
      for(const sign of [-1,1])rim(sign*(span/2+.045),(head+foot)/2,.09,head-foot,depth+.088)
    }
  }
  const mesh=batch.mesh(concrete(site,light,stone,grit))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.setAttribute('datum',new T.Float32BufferAttribute(datum,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
