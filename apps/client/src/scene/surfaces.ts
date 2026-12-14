import * as T from 'three'
import type {Building} from '@rift/game'
import {Batch,texture} from './geometry.js'
import {roofMaterial} from './homes.js'
import {roomLight,contactCount,contactInputs,contactVaryings,contactVertex,contactFragment,contactFunction} from './roomLight.js'

// Base colour and tangent normals are paired; the last dimensions are metres per tile.
const finishes={
  brick:['factory_brick',.86,.01,1.28,1.68,1.68],
  plaster:['rough_plaster_broken',.91,0,1.81,4.9,4.9],
  timber:['old_wooden_floor_01',.57,0,1.32,3.15,3.15],
  sheet:['worn_corrugated_iron',.61,.44,1.57,2.35,2.35],
  cement:['concrete_wall_004',.92,0,1.36,3.7,3.7],
  granite:['rock_face_03',.93,.01,1.06,3.5,3.5]
} as const
export type Finish=keyof typeof finishes|'tiles'|'stucco'

const floorFinish=(id:Finish)=>id==='timber'||id==='cement'

function material(id:Finish){
  if(id==='tiles')return roofMaterial()
  const [source,roughness,metalness,gain,width,height]=finishes[id==='stucco'?'plaster':id]
  const map=texture(source+'_diff_1k'),normalMap=texture(source+'_nor_gl_1k',false)
  for(const tex of [map,normalMap])tex.repeat.set(1/width,1/height)
  const strength=id==='stucco'?.41:id==='sheet'?.79:id==='granite'?1.15:.57
  const m=new T.MeshStandardMaterial({
    // Neutralise the warm cast already baked into the plaster photo;
    // the facade tint, not the source lighting, sets the paint colour.
    color:new T.Color(id==='plaster'||id==='stucco'?0xd2dff6:0xffffff).multiplyScalar(gain),
    vertexColors:true,normalMap,map,
    normalScale:new T.Vector2(strength,strength),roughness,metalness,
  })
  if(id==='granite')return m
  const floor=floorFinish(id)
  m.customProgramCacheKey=()=>floor?'site-floor':id==='stucco'?'painted-render':'site-surface'
  m.onBeforeCompile=shader=>{
    const vars=`varying vec4 vRoom;varying vec4 vStory;flat varying vec4 vOpening;
      ${floor?contactVaryings:''}
    `
    shader.vertexShader=vars+`attribute vec4 room;attribute vec2 story;attribute vec4 opening;
      ${floor?contactInputs:''}
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vRoom=room;
      vRoom.y*=opening.x<0.?-1.:1.;
      vOpening=abs(opening)*vec4(.125,.0625,.0625,.0625);
      // Roof skin is outdoors even though it faces up just like a floor.
      vStory=vec4(story.x,abs(story.y),story.y<0.?1.:dot(normal.xz,sign(room.xy)),normal.y);
      ${floor?contactVertex:''}
    `)
    shader.fragmentShader=vars+(floor?contactFunction:'')+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      ${id==='stucco'?'diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*.82,.32);':''}
      vec2 margin=vRoom.zw-abs(vRoom.xy);
      float wallDistance=min(margin.x,margin.y);
      float inside=1.-smoothstep(.02,.78,vStory.z);
      float height=mod(vStory.x+.01,vStory.y);
      // One existing, vertically stretched albedo tap drives water marks,
      // edge wear and roughness, without another texture or render pass.
      float grit=texture2D(map,vMapUv*vec2(1.71,.29)).r;
      float vertical=1.-abs(vStory.w);
      float runoff=1.-smoothstep(.06,.53,grit);
      float cove=1.-smoothstep(.08,.92,vStory.y-height);
      float splash=1.-smoothstep(.04,.95+runoff*.45,vStory.x);
      float corner=1.-smoothstep(.04,.95,max(margin.x,margin.y));
      float joint=1.-smoothstep(.0,.35,min(height,vStory.y-height)+.1*grit);
      float stain=vertical*(cove*(.16+.18*runoff)+splash*(.26+.28*runoff));
      float wear=clamp(stain+.28*runoff+.3*joint*vertical,0.,1.);
      diffuseColor.rgb*=1.-stain*vec3(.88,.94,1.);
      float contact=1.-.27*corner-.29*joint*vertical;
      contact*=1.-.41*(1.-vertical)*(1.-smoothstep(.13,.92,wallDistance));
      contact*=1.-vertical*(.26*cove+.24*(1.-smoothstep(.02,.27,vStory.x)));
      ${floor?`if(vStory.w>.9&&inside>.5&&vViewPosition.z<40.){
        float gap=1.;
        ${contactFragment}
        float shade=(1.-smoothstep(.0,.05,gap))*.39+(1.-smoothstep(.01,.42,gap))*.24;
        contact*=1.-shade*(1.-smoothstep(26.,40.,vViewPosition.z));
      }`:''}
      // Diffuse sky enters through the actual apertures. Their spread
      // softens with distance, while direct sun still uses shadow maps.
      vec3 bounce=vec3(1.);
      if(inside>.0){
        float back=step(vRoom.y,0.);
        vec2 fromWindow=vec2(abs(vRoom.y),abs(abs(vRoom.x)-vOpening.x*(1.-back)));
        vec2 halfSpan=vec2(vOpening.z,mix(vOpening.y,vOpening.w,back));
        vec2 softness=.21+.31*max(margin,vec2(0.));
        vec2 beam=(1.-smoothstep(halfSpan-softness,halfSpan+softness,fromWindow))*step(vec2(.01),halfSpan);
        vec2 daylight=beam*(1.-smoothstep(vec2(.5),min(vRoom.zw,vec2(4.6)),margin));
        float spill=daylight.x+daylight.y;
        float edgeFill=1.-smoothstep(.3,2.4,wallDistance);
        float uplight=1.-smoothstep(.38,1.,height/vStory.y);
        float lamp=1./(1.+dot(vRoom.xy*vRoom.xy,vec2(.41,.073)));
        bounce=vec3(.34,.38,.45)+vec3(.075,.095,.12)*edgeFill;
        bounce+=vec3(.32,.24,.15)*lamp;
        bounce+=vec3(.68,.75,.84)*spill*(.5+.5*uplight);
        bounce*=1.-.19*cove*vertical;
      }
      diffuseColor.rgb*=mix(vec3(1.),bounce,inside);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.17*(grit-.33)-.13*wear,.34,.98);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(mix(nonPerturbedNormal,normal,.82+.36*wear));
    `).replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      reflectedLight.indirectDiffuse*=contact;
      reflectedLight.directDiffuse*=contact;
      reflectedLight.indirectSpecular*=contact*(1.-.36*inside);
      reflectedLight.directSpecular*=contact*(1.-.45*inside);
    `)
  }
  return m
}

export class SiteMaterials {
  private cache=new Map<Finish,T.MeshStandardMaterial>()
  get(key:Finish){
    let m=this.cache.get(key)
    if(!m){
      m=material(key)
      this.cache.set(key,m)
    }
    return m
  }
}

// A building need not occupy a separate draw call. Carry its local coordinates
// with each vertex so lighting and dirt cannot bleed across adjacent rooms.
export class Surfaces {
  private batches=new Map<Finish,Batch>()
  private spans=new Map<Finish,{end:number;building:Building;plan:ReturnType<typeof roomLight>}[]>()
  get(id:Finish) {
    if(!this.batches.has(id)){
      this.batches.set(id,new Batch())
      this.spans.set(id,[])
    }
    return this.batches.get(id)!
  }
  seal(building:Building){
    const plan=roomLight(building)
    for(const [key,batch] of this.batches){
      const list=this.spans.get(key)!
      if(batch.vertexCount!==(list.at(-1)?.end??0))list.push({end:batch.vertexCount,building,plan})
    }
  }
  *meshes(library:SiteMaterials){
    for(const [key,batch] of this.batches){
      if(!batch.vertexCount)continue
      const mesh=batch.mesh(library.get(key))
      const {position,normal,uv}=mesh.geometry.attributes
      // Only metre-scale, room-local lighting inputs use half precision.
      // World positions, collision solids and texture coordinates stay exact.
      const room=new T.Float16BufferAttribute(position.count*4,4)
      const story=new T.Float16BufferAttribute(position.count*2,2)
      const opening=new T.BufferAttribute(new Int8Array(position.count*4),4)
      const feet=Array.from({length:floorFinish(key)?contactCount:0},()=>new T.BufferAttribute(new Int8Array(position.count*4),4))
      let i=0
      for(const {end,building:b,plan} of this.spans.get(key)!){
        for(;i<end;i++){
          const x=position.getX(i)-b.x,y=position.getY(i)-b.y,z=position.getZ(i)-b.z
          room.setXYZW(i,x,z,b.w/2,b.d/2)
          story.setXY(i,y,y>b.h*b.levels+.02?-b.h:b.h)
          opening.set(plan.openings,i*4)
          if(feet.length&&normal.getY(i)>.9){
            const level=Math.round(y/b.h),contacts=plan.feet[level]
            if(contacts&&Math.abs(y-level*b.h)<.03){
              for(let j=0;j<feet.length&&j<contacts.length;j++)feet[j].set(contacts[j],i*4)
            }
          }
          const across=Math.abs(normal.getX(i))>.5
          const plane=Math.abs(normal.getY(i))>.5
          uv.setXY(i,(across?z:x)+(b.seed%37),plane?z:y)
        }
      }
      mesh.geometry.setAttribute('opening',opening)
      feet.forEach((a,j)=>mesh.geometry.setAttribute('foot'+j,a))
      mesh.geometry.setAttribute('room',room)
      mesh.geometry.setAttribute('story',story)
      yield mesh
    }
  }
}
