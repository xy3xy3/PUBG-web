import * as T from 'three'
import type {Building} from '@rift/game'
import {Batch,texture} from './geometry.js'
import {roofMaterial} from './homes.js'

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
  m.customProgramCacheKey=()=>id==='stucco'?'painted-render':'site-surface'
  m.onBeforeCompile=shader=>{
    shader.vertexShader=`attribute vec4 room;attribute vec2 story;
      varying vec4 vRoom;varying vec3 vStory;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vRoom=room;
      vec2 outward=sign(room.xy);
      vStory=vec3(story,dot(normal.xz,outward));`)
    shader.fragmentShader='varying vec4 vRoom;varying vec3 vStory;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Limewash leaves part of the underlying plaster grain visible.
      ${id==='stucco'?'diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*.82,.32);':''}
      vec2 margin=vRoom.zw-abs(vRoom.xy);
      float wallDistance=min(margin.x,margin.y);
      float inside=1.-smoothstep(-.3,.5,vStory.z);
      float height=mod(vStory.x+.01,vStory.y);
      // Stretch a second projection of the same local material along
      // gravity. Runoff gathers below the eaves and at the foot of walls;
      // keep it off horizontal floors and out of the room centre.
      float grit=texture2D(map,vMapUv*vec2(1.71,.29)).r;
      float vertical=smoothstep(.01,.09,abs(vStory.z));
      float runoff=1.-smoothstep(.06,.53,grit);
      float cove=1.-smoothstep(.08,.78,vStory.y-height);
      float splash=1.-smoothstep(.04,.95+runoff*.45,vStory.x);
      float corner=1.-smoothstep(.03,.72,max(margin.x,margin.y));
      float joint=1.-smoothstep(.0,.34,min(height,vStory.y-height)+.13*grit);
      float ao=1.-.35*joint-.26*corner;
      ao*=1.-.48*(1.-vertical)*(1.-smoothstep(.11,.8,wallDistance));
      float stain=vertical*(cove*(.23+.22*runoff)+splash*(.38+.34*runoff));
      diffuseColor.rgb*=1.-stain*vec3(.88,.94,1.);
      vec3 bounce=mix(vec3(.63,.67,.72),vec3(.46,.5,.58),smoothstep(.3,3.,wallDistance));
      float pool=exp(-.095*dot(vRoom.xy,vRoom.xy*vec2(1.,.32)));
      bounce+=vec3(.39,.32,.22)*pool;
      diffuseColor.rgb*=max(.19,ao)*mix(vec3(1.),bounce,inside);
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
  private spans=new Map<Finish,{end:number;building:Building}[]>()
  get(id:Finish) {
    if(!this.batches.has(id)){
      this.batches.set(id,new Batch())
      this.spans.set(id,[])
    }
    return this.batches.get(id)!
  }
  seal(building:Building){
    for(const [key,batch] of this.batches){
      const list=this.spans.get(key)!
      if(batch.vertexCount!==(list.at(-1)?.end??0))list.push({end:batch.vertexCount,building})
    }
  }
  *meshes(library:SiteMaterials){
    for(const [key,batch] of this.batches){
      if(!batch.vertexCount)continue
      const mesh=batch.mesh(library.get(key))
      const {position,normal,uv}=mesh.geometry.attributes
      const room=new T.BufferAttribute(new Float32Array(position.count*4),4)
      const story=new T.BufferAttribute(new Float32Array(position.count*2),2)
      let i=0
      for(const {end,building:b} of this.spans.get(key)!){
        for(;i<end;i++){
          const x=position.getX(i)-b.x,y=position.getY(i)-b.y,z=position.getZ(i)-b.z
          room.setXYZW(i,x,z,b.w/2,b.d/2)
          story.setXY(i,y,b.h)
          const across=Math.abs(normal.getX(i))>.5
          const plane=Math.abs(normal.getY(i))>.5
          uv.setXY(i,(across?z:x)+(b.seed%37),plane?z:y)
        }
      }
      mesh.geometry.setAttribute('room',room)
      mesh.geometry.setAttribute('story',story)
      yield mesh
    }
  }
}
