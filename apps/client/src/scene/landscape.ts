import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {isBrMap,ground,roadDistance,world,monsoonWildSurface,type MapId,type State} from '@rift/game'
import {texture} from './geometry.js'
import {bootcampYard,estuaryApproachY} from './monsoon.js'
import {Foliage} from './foliage.js'
import {Weather} from './weather.js'
import {bakeIslandShade,islandLight} from './islandShade.js'
import {cutMesh,cutsNear,cutVersion} from './terrainCuts.js'
import type {ShadowLevel} from '../controls.js'

// Trees and foundations share the same baked shelter channel. Work is
// limited to each footprint, not every building at every terrain texel.
export function shadeFootprint(data:Uint8Array,n:number,step:number,b:{x:number;z:number;w:number;d:number}){
  const x0=b.x/step+n/2-.5,z0=b.z/step+n/2-.5
  const w=b.w*.5/step,d=b.d*.5/step,pad=2.2/step
  for(let z=Math.max(0,Math.ceil(z0-d-pad));z<=Math.min(n-1,z0+d+pad);z++){
    const dz=Math.max(0,Math.abs(z-z0)-d)
    for(let x=Math.max(0,Math.ceil(x0-w-pad));x<=Math.min(n-1,x0+w+pad);x++){
      const dx=Math.max(0,Math.abs(x-x0)-w)
      const f=Math.max(0,1-(dx*dx+dz*dz)/(pad*pad))
      const k=4*(z*n+x)+1
      data[k]=Math.max(data[k],Math.round(232*f*f))
    }
  }
}

// Shared height and canopy mask, aligned to the simulation's world coordinates.
function surfaceMap(mode:MapId,weather:Weather) {
  const {radius,boxes}=world(mode)
  const n=isBrMap(mode)?512:192
  const channels=new Uint8Array(n*n*4)
  const step=2*radius/n
  const heights=isBrMap(mode)?new Float32Array(n*n):null
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)*step-radius,z=(Math.floor(i/n)+.5)*step-radius
    const y=ground(mode,x,z)
    if(heights)heights[i]=y
    channels[4*i]=T.MathUtils.clamp(128+y*20,0,255)
    // Keep the winding gravel lanes continuous on coarse LODs. Distance
    // shares the unused blue channel so this needs no extra texture fetch.
    if(isBrMap(mode))channels[4*i+2]=Math.min(255,roadDistance(mode,x,z)*25.5)
    channels[4*i+3]=mode==='sanhok'?y>1?Math.round(255*monsoonWildSurface(x,z)):0:255
  }
  for(const t of boxes){
    if(t.kind!=='pine')continue
    const width=t.h*.44/step,cx=(t.x+radius)/step-.5,cz=(t.z+radius)/step-.5
    for(let x=Math.max(0,Math.floor(cx-width));x<Math.min(n,cx+width);x++){
      for(let z=Math.max(0,Math.floor(cz-width));z<Math.min(n,cz+width);z++){
        const ix=4*(z*n+x)+1
        const shade=1-Math.min(1,Math.hypot(cx-x,cz-z)/width)
        channels[ix]=Math.max(channels[ix],255*shade)
      }
    }
  }
  // The same physical cover stops falling drops and screens the ground.
  // Include open-sided awnings and bridges, not just building foundations.
  for(const roof of weather.roofs)shadeFootprint(channels,n,step,roof)
  if(heights)bakeIslandShade(channels,heights,n,step,boxes)
  const tex=new T.DataTexture(channels,n,n)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// Each terrain patch retains its full boundary, even in the coarse index buffer.
// This avoids cracks when one side of a shared edge swaps its LOD.
function tile(mode:MapId, span:number, cx:number, cz:number, n:number) {
  const grid=new T.PlaneGeometry(span,span,n,n).rotateX(-Math.PI/2).translate(cx,0,cz)
  const {position:pos,uv}=grid.attributes
  const fields:number[]=[]
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),y=ground(mode,x,z)
    pos.setY(i,mode==='sanhok'?estuaryApproachY(x,z,y):y)
    uv.setXY(i,x/10,z/10)
    fields.push(Math.min(roadDistance(mode,x,z),10),y,
      .5+.2*Math.sin(x*.45+z*.2)+.15*Math.cos(x*.12-z*.29)+.15*Math.sin(x*.08))
  }
  grid.setAttribute('fields',new T.Float32BufferAttribute(fields,3))
  grid.setAttribute('excavation',new T.Float32BufferAttribute(new Float32Array(pos.count),1))
  grid.computeVertexNormals()
  if(!isBrMap(mode))return {grid,far:grid.index}
  const ix:number[]=[], row=n+1, block=4
  for(let x=0;x<n;x+=block) for(let z=0;z<n;z+=block) {
    const a=z*row+x,b=a+block,c=b+block*row,d=c-block
    if(x&&z&&x+block<n&&z+block<n) {
      ix.push(a,d,b,b,d,c)
      continue
    }
    const center=(a+c)/2
    const join=(from:number,to:number,edge:boolean)=>{
      const count=edge?block:1
      const step=(to-from)/count
      for(let i=0;i<count;i++)ix.push(center,from+i*step,from+(i+1)*step)
    }
    join(a,d,!x)
    join(d,c,z+block===n)
    join(c,b,x+block===n)
    join(b,a,!z)
  }
  return {grid,far:new T.Uint16BufferAttribute(ix,1)}
}

export function terrainFinish(material:T.MeshStandardMaterial,mode:MapId){
  let active=false
  material.customProgramCacheKey=()=>active?mode+':film':mode
  return {
    get header(){return active?'#define RAIN_FILM\n':''},
    setQuality(high:boolean,shadows:boolean,level?:ShadowLevel){
      const enabled=high&&shadows&&level!=='off'&&level!=='low'
      if(active===enabled)return
      active=enabled
      material.needsUpdate=true
    }
  }
}

function terrain(mode:MapId,scene:T.Scene,surface:T.DataTexture,weather:Weather) {
  const rock=texture('rocky_terrain_02_diff_1k'), pebble=texture('gravelly_sand_diff_1k')
  const material=new T.MeshStandardMaterial({
    map:rock, normalMap:texture('sparse_grass_nor_gl_1k',false),
    normalScale:new T.Vector2(.52,.52), roughness:.91
  })
  const maps={
    pebble,surface,forest:texture('forest_floor_diff_1k'),road:texture('asphalt_01_diff_1k'),
    turfMap:texture('sparse_grass_diff_1k'),aerial:texture('aerial_grass_rock_diff_1k')
  }
  material.userData=maps
  // Compile the optional film out of the inexpensive path entirely. Only a
  // settings change can invalidate the shader; rain and eye height never do.
  const detail=terrainFinish(material,mode)
  material.onBeforeCompile=shader=>{
    for(const [k,tex] of Object.entries(maps))shader.uniforms[k]={value:tex}
    shader.uniforms.rain=weather.wetness
    shader.uniforms.fallingRain=weather.rainfall
    shader.uniforms.windTime=weather.time
    shader.uniforms.radius={value:world(mode).radius}
    shader.vertexShader='attribute vec3 fields; attribute float excavation; varying vec4 vFields; varying float vCut;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vFields=vec4(fields,normal.y); vCut=excavation;')
    // Evaluate from the shared profile per fragment. Interpolating an
    // unsigned distance across a coarse triangle erases narrow stretches.
    const roads=isBrMap(mode)?'float dist=surfaceData.b*10.;':'float dist=vFields.x;'
    shader.fragmentShader=`${detail.header}${mode==='foundry'?'#define FOUNDRY':mode==='sanhok'?'#define MONSOON':mode==='br'?'#define COASTLAND':''}
      uniform sampler2D pebble,forest,surface,road,turfMap,aerial;
      uniform float radius,rain,windTime,fallingRain;
      varying vec4 vFields; varying float vCut;\n`+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      #if defined(COASTLAND) || defined(MONSOON)
        // Oblique projection exposes vertical strata instead of stretching
        // the top-down swatch into streaks on steep banks. One map read.
        vec2 rockUV=vec2(vMapUv.x-.41*vMapUv.y,vFields.y*.103+.22*vMapUv.y);
        vec3 rock=texture2D(map,rockUV).rgb;
      #else
        vec3 rock=texture2D(map,vMapUv).rgb;
      #endif
      vec3 gravel=texture2D(pebble,vMapUv*2.43).rgb;
      vec2 worldXZ=vMapUv*10.;
      #if defined(COASTLAND) || defined(MONSOON)
        // A second scale folded into the existing world-space texture read:
        // an irregular coarse drift breaks the repeated aerial swatch.
        vec2 mosaic=mat2(.93,.36,-.36,.93)*worldXZ;
        vec3 field=texture2D(aerial,mosaic*.0082+vec2(vFields.z-.5,vFields.w-1.)*.018).rgb;
      #else
        vec3 field=texture2D(aerial,worldXZ*.009).rgb;
      #endif
      vec4 surfaceData=texture2D(surface,.5+worldXZ/(2.*radius));
      float canopy=surfaceData.g;
      vec2 xz=abs(worldXZ);
      float r=length(xz);
      ${roads}
      float track=dist+.29*(gravel.g-.15);
      float wet=smoothstep(-.2,1.4,vFields.y);
      float grass=smoothstep(.78,3.22,vFields.y)*smoothstep(3.0,4.7,track+.46*vFields.z+field.g*3.);
      float slope=1.-smoothstep(.54,.92,vFields.w+.18*field.r);
      vec3 turf=texture2D(turfMap,vMapUv*2.19).rgb*vec3(1.06,1.34,1.32);
      vec3 litter=texture2D(forest,vMapUv*2.48).rgb*vec3(.64,.8,.62);
      turf=mix(turf,litter,smoothstep(.09,.6,canopy+.68*rock.g));
      turf*=mix(vec3(.74,.9,.86),vec3(1.21,1.16,1.01),vFields.z);
      turf=mix(turf,field*vec3(.85,1.07,.99),smoothstep(21.,145.,length(vViewPosition))*.76);
      #if defined(COASTLAND) || defined(MONSOON)
        float viewRange=length(vViewPosition);
        // Grass thins into soil at the road verge and into fine sand and
        // rock along the waterline. Keep transitions in metres, not UVs.
        float grit=clamp((gravel.g-.15)*2.1+(field.g-.119)*4.+(rock.r-.08)*3.,-.63,.69);
        float cliff=1.-smoothstep(.71,.966,vFields.w+.115*grit);
        float beach=1.-smoothstep(.48,3.23,vFields.y+1.46*grit);
        float verge=smoothstep(2.93,4.68,track+grit);
        grass=verge*mix(1.-beach,1.,cliff);
        // Exposed rock has a cooler, less saturated face than pasture.
        float strata=clamp(.55+grit+.33*(vFields.z-.5),.1,.82);
        vec3 face=mix(vec3(.91,.83,.72)*max(.025,2.34*rock.g-.074),gravel*vec3(.38,.62,.98),strata);
        face*=.67+1.3*field.g+.47*strata;
        slope=max(slope,cliff);
      #endif
      #ifdef COASTLAND
        // Alternate the harvest in adjacent lowland fields; leave shaded
        // ground, ridges and sand outside the crop mask.
        vec2 farm=mat2(.96,-.28,.28,.96)*worldXZ;
        vec2 parcels=farm/vec2(54.,36.);
        vec2 plots=fract(parcels);
        float harvest=fract(dot(floor(parcels),vec2(.317,.799))+.43);
        vec2 rims=min(plots,1.-plots);
        float tilled=smoothstep(.014,.071,min(rims.x,rims.y)+.06*(gravel.g-.18));
        tilled*=smoothstep(.95,.998,vFields.w)*(1.-smoothstep(12.,24.,vFields.y))*(1.-canopy);
        tilled*=smoothstep(.04,.18,field.r);
        vec3 crop=mix(vec3(.78,.99,.89),vec3(1.64,1.29,.74),smoothstep(.03,.76,harvest));
        turf=mix(turf,turf*crop,tilled*.86);
      #endif
      #if defined(COASTLAND) || defined(MONSOON)
        turf=mix(turf,face,slope);
      #else
        turf=mix(turf,rock*vec3(1.03,1.,.98),slope);
      #endif
      turf*=(.68+1.23*field.g)*(1.-.55*canopy);
      vec3 dirt=gravel*mix(vec3(1.25,1.22,1.12),vec3(.57,.6,.63),smoothstep(1.,3.,vFields.y));
      float asphalt=1.-smoothstep(2.76,3.12,track+.32*rock.r);
      vec3 paving=texture2D(road,vMapUv*2.92).rgb*vec3(1.06,1.11,1.16);
      float wheel=1.-smoothstep(.08,.38,abs(abs(track-1.42)-.64));
      paving*=1.-.18*wheel;
      #if defined(COASTLAND) || defined(MONSOON)
        // A weathered gravel shoulder, not grass painted right up to the
        // tarmac. The narrow paint stripe wears away before the verge.
        asphalt=1.-smoothstep(2.68,3.23,track+.43*grit);
        float shoulder=smoothstep(2.58,3.22,track)*(1.-smoothstep(3.19,4.85,track+grit));
        dirt*=mix(vec3(.79,.86,.93),vec3(1.13,1.12,1.08),shoulder);
        paving*=.83+.28*grit+.13*vFields.z;
      #endif
      dirt=mix(dirt,paving,asphalt);
      float edge=1.-smoothstep(.055,.1,abs(track-2.51));
      float center=(1.-smoothstep(.02,.074,track))*step(.56,fract((xz.x+xz.y)*.186));
      #ifdef MONSOON
        // Clay roads with two worn tracks rather than Skeld's striped belt.
        vec3 laterite=mix(gravel,field,.14)*vec3(.97,.74,.55)*(1.-.23*wheel);
        // Irregular abrasion breaks up the perfectly straight gravel verge.
        float scuff=clamp((gravel.r-.2)*2.4+(field.r-.11)*1.8,-.34,.42);
        grass*=smoothstep(2.48,3.75,track+scuff);
        dirt=mix(dirt*vec3(1.14,1.09,.96),laterite,asphalt);
        dirt*=.92+.32*rock.g+.18*field.r;
        turf*=mix(vec3(.59,.93,.84),vec3(.49,.84,.75),canopy);
        dirt*=mix(vec3(.78,.81,.89),vec3(1.),beach);
        float chalk=1.-smoothstep(43.,62.,length((worldXZ-vec2(224.,44.))*vec2(1.,1.14)));
        vec3 limestone=rock*vec3(1.6,1.45,1.18);
        turf=mix(turf,limestone,chalk*.91);
        dirt=mix(dirt,mix(limestone,gravel*vec3(1.3,1.15,.87),.34),chalk*.85);
        vec2 yardEdge=abs(worldXZ-vec2(${bootcampYard.x}.0,${bootcampYard.z}.0))-vec2(${bootcampYard.halfWidth}.0,${bootcampYard.halfLength}.0);
        float court=1.-smoothstep(-1.5,${bootcampYard.edge}.0,max(yardEdge.x,yardEdge.y)+(gravel.g-.25)*1.1);
        grass*=1.-max(court,surfaceData.a*.94);
        dirt=mix(dirt,gravel*vec3(1.36,.98,.66),surfaceData.a*(1.-asphalt));
        dirt=mix(dirt,mix(gravel,field,.15)*vec3(1.54,1.03,.68),court*(1.-asphalt));
      #elif defined(COASTLAND)
        float paint=smoothstep(-.27,.24,grit+.45*(vFields.z-.44));
        float stripeFade=1.-smoothstep(.052,.24,fwidth(dist));
        dirt+=mix(vec3(.26,.25,.22)*edge,vec3(.49,.32,.1),center)*paint*stripeFade;
      #else
        dirt+=mix(vec3(.39,.33,.23)*edge,vec3(.73,.41,.09),center)*smoothstep(.012,.125,gravel.r);
      #endif
      dirt*=1.-.38*canopy;
      #ifndef RAIN_FILM
        float puddle=rain*(.3+.7*asphalt)*smoothstep(.04,.2,field.g+gravel.g*.3);
      #endif
      #ifdef FOUNDRY
        float yard=1.-smoothstep(43.,50.,max(xz.x,xz.y)+rock.g*4.);
        vec2 grid=abs(fract(worldXZ*.21)-.5);
        float seam=smoothstep(.49,.499,max(grid.x,grid.y));
        float rust=smoothstep(.065,.19,field.r+.16*rock.r);
        vec3 slab=mix(vec3(.145,.161,.158),vec3(.191,.12,.071),rust);
        slab*=.67+.29*gravel.g+.74*rock.r-.38*seam;
        float stripe=step(.5,fract((worldXZ.x+worldXZ.y)*1.21));
        float apron=(1.-smoothstep(.29,.36,abs(xz.x-34.1)))*step(xz.y,12.);
        slab=mix(slab,mix(vec3(.019),vec3(.89,.45,.07),stripe),apron*smoothstep(.03,.14,gravel.r));
        grass*=1.-yard;
        dirt=mix(dirt,slab,yard*(1.-asphalt));
        #ifndef RAIN_FILM
          puddle=max(puddle,yard*smoothstep(.03,.23,field.r+gravel.g*.32)*(.44+.55*rain));
        #endif
      #endif
      float cloud=texture2D(aerial,worldXZ*.004+vec2(windTime*.0035,0.)).g;
      float exposed=smoothstep(.008,.095,vCut);
      dirt=mix(dirt,gravel*vec3(.78,.65,.49),exposed*.64);
      grass*=1.-exposed;
      diffuseColor.rgb=mix(dirt,turf,grass)*mix(vec3(.52,.58,.57),vec3(1.),wet)
        *(.86+.18*smoothstep(.04,.23,cloud));
      #if defined(COASTLAND) || defined(MONSOON)
        // The near shadow map covers 72 m. Introduce the soft canopy/roof
        // projection as the real shadow leaves its footprint, never twice.
        float shade=max(0.,(surfaceData.r*255.-128.)/127.);
        #ifdef USE_SHADOWMAP
          shade*=smoothstep(24.,53.,viewRange);
        #endif
        shade*=1.-.76*rain;
        diffuseColor.rgb*=1.-vec3(.69,.62,.52)*shade;
      #endif
      #ifdef RAIN_FILM
        // Water beads on sealed surfaces and drains from steep ground. Keep
        // the pools in world space so neither wind nor camera moves them.
        float sealed=asphalt;
        float supply=rain;
        #ifdef MONSOON
          sealed*=.65;
        #endif
        #ifdef FOUNDRY
          sealed=max(sealed,yard);
          supply=max(supply,.44*yard);
        #endif
        float span=length(vViewPosition);
        float openSky=1.-smoothstep(.12,.86,canopy);
        float film=supply*openSky*wet*(1.-.72*grass);
        float levelGround=smoothstep(.976,.999,vFields.w);
        float puddle=0.;
        if(film>.01 && levelGround>.01 && span<92.){
          // One coarse lookup of existing terrain grain breaks up the film;
          // gravel flecks roughen its fringe and wheel ruts retain water.
          float pool=textureLod(aerial,worldXZ*.061+vec2(.48,.17),4.1).g;
          pool+=.095*(.15-gravel.g)+.14*(.08-rock.g)+.023*wheel*asphalt;
          float boundary=.162-.019*sealed-.012*exposed+.035*(1.-supply);
          puddle=film*levelGround*smoothstep(boundary-.013,boundary+.013,pool)
            *(1.-smoothstep(42.,92.,span));
        }
        diffuseColor.rgb*=1.-film*vec3(.26,.22,.20)-.19*puddle;
      #else
        diffuseColor.rgb*=1.-.39*puddle;
      #endif
      float submerged=1.-smoothstep(-.33,.61,vFields.y);
      if(submerged>0.){
        vec2 ripples=worldXZ*.87+sin(worldXZ.yx*1.12+windTime*.7)*.76;
        float bands=sin(ripples.x*3.+windTime*.48)+cos(ripples.y*3.6-windTime*.55);
        float ripple=pow(1.-min(1.,abs(bands)*.66),3.);
        vec3 floorColor=gravel*vec3(.19,.73,.91)*(.64+.45*ripple);
        diffuseColor.rgb=mix(diffuseColor.rgb,floorColor,submerged);
        asphalt*=1.-submerged;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      #ifdef RAIN_FILM
        float dryRoughness=roughnessFactor-.31*asphalt;
        float damp=mix(dryRoughness,.56-.20*sealed,film);
        roughnessFactor=mix(damp,.14+.065*fallingRain,puddle);
      #else
        roughnessFactor=max(.21,roughnessFactor-.31*asphalt-.51*puddle);
      #endif
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifdef RAIN_FILM
        // Smoother pools reflect the existing environment probe. No second
        // view of the scene and no reflective geometry over the ground.
        normal=normalize(mix(normal,nonPerturbedNormal,.12*film+.81*puddle));
        if(puddle*fallingRain>.01 && span<16.){
          vec2 patchUV=worldXZ*2.3;
          vec2 cell=floor(patchUV);
          vec3 seed=fract(cell.xyx*vec3(.11369,.13787,.10973));
          seed+=dot(seed,seed.yzx+17.3);
          vec2 impactCenter=fract((seed.xx+seed.yz)*seed.zy);
          vec2 offset=fract(patchUV)-(.32+.36*impactCenter);
          float age=fract(windTime*1.82+seed.z);
          float ring=1.-smoothstep(.0,.045,abs(length(offset)-age*.29));
          float pulse=ring*(1.-age)*puddle*fallingRain*(1.-smoothstep(5.,16.,span));
          normal=normalize(normal+mat3(viewMatrix)*vec3(offset.x,0.,offset.y)*(.52*pulse));
        }
      #endif
    `).replace('#include <opaque_fragment>',`
      #if defined(RAIN_FILM) && defined(USE_FOG)
        // The environment probe is baked once. Fold the live horizon tint
        // into the grazing reflection as cloud cover changes during play.
        float glancing=1.-clamp(dot(normal,geometryViewDir),0.,1.);
        vec3 horizon=fogColor*vec3(.20,.28,.37);
        outgoingLight+=horizon*puddle*(.12+.58*glancing*glancing);
      #endif
      #include <opaque_fragment>
    `).replace('#include <fog_fragment>',`
      #include <fog_fragment>
      #if defined(RAIN_FILM) && defined(USE_FOG)
        // Only a faint veil above low, open ground in rain. Fade into the
        // existing fog instead of layering more colour onto the horizon.
        float valley=1.-smoothstep(5.,22.,vFields.y);
        float mist=fallingRain*valley*openSky*smoothstep(19.,85.,span);
        mist*=step(0.,cameraPosition.y)*(1.-fogFactor)*.105;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,mist);
      #endif
    `)
  }
  const count=isBrMap(mode)?9:mode==='training'?4:2, span=(world(mode).radius+10)*2/count
  const pieces:TerrainPiece[]=[]
  for(let i=0;i<count;i++) for(let j=0;j<count;j++){
    const cx=span*(i+.5-count/2),cz=span*(j+.5-count/2)
    const {grid,far}=tile(mode,span,cx,cz,isBrMap(mode)?52:49)
    const mesh=new T.Mesh(grid,material)
    mesh.receiveShadow=true
    pieces.push({cx,cz,near:grid.index,far,mesh,base:grid,key:''})
    scene.add(mesh)
  }
  const update=isBrMap(mode)?terrainLod(pieces,span):()=>{}
  const dispose=()=>{
    // The scene will release the active geometry. Dispose detached originals.
    for(const {mesh,base} of pieces)if(mesh.geometry!==base)base.dispose()
  }
  return {update,dispose,setQuality:detail.setQuality}
}

type TerrainPiece={cx:number;cz:number;mesh:T.Mesh<T.PlaneGeometry>;base:T.PlaneGeometry;
  near:T.BufferAttribute|null;far:T.BufferAttribute|null;key:string}

// Every tile and excavation switches at a radial threshold. By the triangle
// inequality no decision can change until movement reaches the closest one.
// Always measure from the last real traversal, not the preceding frame.
export function terrainLod(pieces:TerrainPiece[],span:number){
  let x=0,z=0,radius=-1,margin=0,previous:State['terrainCuts']
  return (eye:T.Vector3,range:number,s:Pick<State,'config'|'terrainCuts'>)=>{
    const r=eye.y<95?range:0
    const edits=r&&s.terrainCuts?.length?s.terrainCuts:undefined
    if(edits===previous&&r===radius&&(!r||x===eye.x&&z===eye.z||Math.hypot(eye.x-x,eye.z-z)<margin))return
    previous=edits
    x=eye.x;z=eye.z;radius=r; margin=Infinity
    const close=(cx:number,cz:number)=>{
      const distance=Math.hypot(x-cx,z-cz)
      margin=Math.min(margin,Math.abs(distance-r))
      return distance<r
    }
    // Test each edit once so both sides of a tile seam change together.
    const visible=edits?.filter(c=>close(c.x,c.z))
    for(const piece of pieces){
      const {cx,cz,near,far,mesh,base}=piece
      const detail=r&&close(cx,cz)
      if(visible?.length||piece.key){
        const cuts=cutsNear(visible,cx,cz,span/2)
        const key=cuts.length?cutVersion(cuts):''
        if(piece.key!==key){
          if(mesh.geometry!==base)mesh.geometry.dispose()
          mesh.geometry=key?cutMesh(base,cx,cz,{config:s.config,terrainCuts:cuts}):base
          piece.key=key
        }
      }
      if(!piece.key)base.index=detail?near:far
    }
  }
}

function skybox(sky:T.Texture,alps:T.Texture) {
  const shader=new T.ShaderMaterial({
    uniforms:{island:{value:0},clouds:{value:sky},alps:{value:alps},time:{value:0},overcast:{value:0},dusk:{value:false},submerged:{value:false}},
    side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      varying vec3 vSkyRay;
      void main(){
        vSkyRay=mat3(modelMatrix)*position;
        vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec3 vSkyRay;
      uniform sampler2D clouds,alps;
      uniform bool dusk,submerged;
      uniform float time,overcast,island;
      void main() {
        vec3 sky=texture2D(clouds,vUv+vec2(time*.00082,0.)).rgb;
        // Inland maps keep the mountain panorama. A coastal horizon uses
        // lower foothills, and the tropical sea has no snowline at all.
        float horizon=island>.5?1.82:.89;
        vec3 peaks=texture2D(alps,vec2(vUv.x,clamp(.527+(vUv.y-.5)*horizon,.3,.99))).rgb;
        vec3 mixed=mix(peaks,sky,smoothstep(.615,.77,vUv.y)*.51);
        if(island>.5){
          float skyMix=island>1.5?1.:.28+.72*smoothstep(.5,.61,vUv.y);
          mixed=mix(peaks,sky,skyMix);
        }
        mixed=mix(mixed,vec3(.32,.38,.47)*(.45+dot(mixed,vec3(.25,.52,.23))),overcast*.84);
        float veil=1.-smoothstep(.48,.728,vUv.y);
        vec3 color=mix(mixed,vec3(.53,.74,.84),.49*veil*veil);
        if(island>.5){
          vec3 air=mix(vec3(.56,.67,.74),vec3(.38,.46,.54),overcast);
          color=mix(air,color,smoothstep(.492,island>1.5?.579:.55,vUv.y));
        }
        if(dusk){
          vec3 ray=normalize(vSkyRay);
          float glow=max(0.,dot(ray,normalize(vec3(-.36,.33,.91))));
          float mist=1.-smoothstep(.03,.65,ray.y);
          float cloudsLuma=dot(sky,vec3(.22,.69,.09));
          vec3 skyline=color*vec3(.36,.49,.56);
          vec3 amber=vec3(1.,.48,.14)*(.41+.8*pow(glow,6.));
          color=skyline+amber*mist*(.21+.8*cloudsLuma)*(1.-.65*overcast);
          color+=vec3(1.,.68,.32)*(pow(glow,83.)+6.*pow(glow,2900.))*(1.-overcast);
        }
        if(submerged)color=vec3(.0,.138,.159);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(new T.SphereGeometry(1800,60,28),shader)
}

function ocean(sky:T.Texture,surface:T.DataTexture,radius:number,weather:Weather,mode:MapId) {
  const wave=texture('rocky_terrain_02_nor_gl_1k',false)
  const ocean=new T.ShaderMaterial({
    side:T.DoubleSide,
    fog:isBrMap(mode),defines:mode==='sanhok'?{MONSOON:1}:{},
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),wave:{value:wave},clouds:{value:sky},time:weather.time,surface:{value:surface},radius:{value:radius},rain:weather.wetness,
      mirror:{value:null},projection:{value:new T.Matrix4()},reflectScene:{value:false}},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 vPos;
      void main() {
        vPos=position;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D wave, clouds,surface;
      uniform sampler2D mirror;
      uniform mat4 projection;
      uniform bool reflectScene;
      uniform float time,radius,rain;
      varying vec3 vPos;
      void main() {
        // A swimmer crosses several fine normal texels in one frame.
        // Filter only the near-water footprint, not the distant shoreline.
        float span=distance(cameraPosition,vPos);
        float nearWater=(1.-smoothstep(.8,1.5,abs(cameraPosition.y)))*(1.-smoothstep(3.,8.,span));
        vec2 uv=vPos.xz*.041;
        vec2 ripple=texture2D(wave,uv.yx*2.4-time*.015,1.6*nearWater).xy-.5;
        vec2 perturb=texture2D(wave,uv+time*.013,nearWater).xy-.5+ripple*(1.-.6*nearWater);
        vec3 n=normalize(vec3(perturb.x*.29,1.-.34*rain,perturb.y*.3));
        vec3 eye=normalize(cameraPosition-vPos);
        vec3 ray=reflect(-eye,n);
        float fresnel=pow(1.-max(0.,dot(n,eye)),3.);
        vec3 sky=texture2D(clouds,vec2(atan(ray.z,ray.x)/6.283+.5,asin(clamp(ray.y,-1.,1.))/3.1416+.5)).rgb;
        vec4 bed=texture2D(surface,.5+vPos.xz/(2.*radius));
        float depth=max(0.,.50196-bed.r)*12.75;
        float crest=sin(depth*5.+time*1.21+perturb.x*3.);
        float foam=1.-smoothstep(.05,.57,depth-.3*crest-perturb.y);
        #ifdef USE_FOG
          float wash=clamp(.57+.92*perturb.x+.52*ripple.y,0.,1.);
          foam*=wash*(1.-smoothstep(20.,131.,span));
          #ifdef MONSOON
            vec3 base=mix(vec3(.065,.198,.153),vec3(.016,.085,.106),smoothstep(0.,5.8,depth));
          #else
            vec3 base=mix(vec3(.08,.151,.134),vec3(.021,.061,.078),smoothstep(0.,5.6,depth));
          #endif
          base*=(.86+.18*wash)*(1.-.49*bed.g);
        #elif defined(MONSOON)
          vec3 base=mix(vec3(.07,.56,.45),vec3(.006,.12,.16),smoothstep(0.,6.,depth));
        #else
          vec3 base=mix(vec3(.044,.336,.287),vec3(.009,.067,.097),smoothstep(0.,5.,depth));
        #endif
        float reflectance=.09+.6*fresnel;
        if(reflectScene){
          vec4 clip=projection*vec4(vPos,1.);
          vec2 q=clip.xy/max(.001,clip.w);
          vec2 edge=min(q,1.-q);
          // A very narrow rectangular fade reads as the edge of a mirror.
          vec2 rim=smoothstep(vec2(.0),vec2(.18),edge);
          float weight=rim.x*rim.y*(1.-smoothstep(63.,152.,span));
          vec2 drift=perturb*(.009+.011*rain)*min(1.,depth)*vec2(.69,1.);
          sky=mix(sky,texture2D(mirror,q+drift).rgb,weight);
          reflectance+=weight*.18;
        }
        vec3 color=mix(base,sky,reflectance);
        color+=pow(max(0.,dot(ray,normalize(vec3(-.81,.82,-.46)))),120.)*2.;
        color=mix(color,vec3(.69,.85,.84),foam*.54);
        color*=1.-.29*rain;
        #ifndef USE_FOG
          color=mix(color,vec3(.34,.53,.62),smoothstep(350.,1300.,span));
        #endif
        if(cameraPosition.y<0.){
          float opening=smoothstep(.54,.83,-dot(n,eye));
          vec3 filtered=mix(vec3(.012,.23,.24),sky*vec3(.41,.84,.9),opening);
          color=mix(filtered,vec3(.0,.138,.159),1.-exp(-span*.12));
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if(cameraPosition.y>=0.){
          #include <fog_fragment>
        }
      }`
  })
  return new T.Mesh(new T.PlaneGeometry(3000,3000).rotateX(-Math.PI/2),ocean)
}

export class Landscape {
  private reflections?:T.WebGLRenderTarget
  private mirror?:Reflector
  private shores:T.Box3[]=[]
  private frustum=new T.Frustum()
  private clip=new T.Matrix4()
  private reflectedAt=-Infinity
  private sunOffset:T.Vector3
  private lightRight:T.Vector3
  private lightUp:T.Vector3
  private dusk:boolean
  private weather:Weather
  private foliage:Foliage
  private terrain:ReturnType<typeof terrain>
  private sea:ReturnType<typeof ocean>
  private sky=texture('sky')
  private alps=texture('alps')
  private dome=skybox(this.sky,this.alps)
  readonly sun=new T.DirectionalLight(0xffedce,3.55)
  private ambient=new T.HemisphereLight(0xe2f4ff,0xb8b7c5,2.28)
  private fog=new T.FogExp2(0xd4e2e2,.0041)
  constructor(private scene:T.Scene, mode:MapId){
    this.dusk=mode==='foundry'
    this.sunOffset=this.dusk?new T.Vector3(-36,33,91):new T.Vector3(...islandLight)
    this.lightRight=new T.Vector3().crossVectors(this.sun.up,this.sunOffset).normalize()
    this.lightUp=new T.Vector3().crossVectors(this.sunOffset,this.lightRight).normalize()
    this.dome.material.uniforms.dusk.value=this.dusk
    this.dome.material.uniforms.island.value=mode==='sanhok'?2:mode==='br'?1:0
    if(this.dusk){
      this.sun.color.setHex(0xffc080)
      this.ambient.color.setHex(0xb4d5ed)
      this.ambient.groundColor.setHex(0xb6998a)
    }
    scene.fog=this.fog
    this.dome.rotation.y=1.99
    this.dome.renderOrder=-1
    this.weather=new Weather(scene,mode)
    const mask=surfaceMap(mode,this.weather)
    this.dome.material.uniforms.overcast=this.weather.cloud
    this.sea=ocean(this.sky,mask,world(mode).radius,this.weather,mode)
    // Test the view against shallow tiles instead of the ocean's unbounded
    // plane. Interior views should not pay for a second render of the island.
    if(isBrMap(mode)){
      for(let x=-480;x<480;x+=24)for(let z=-480;z<480;z+=24){
        if(ground(mode,x+12,z+12)>0)continue
        this.shores.push(new T.Box3(new T.Vector3(x-12,-.2,z-12),new T.Vector3(x+36,.2,z+36)))
      }
    }
    const bounce=new T.DirectionalLight(0xcde0fc,this.dusk?.4:.55)
    bounce.position.set(15,9,10)
    scene.add(bounce,this.ambient,this.sun,this.sun.target,this.dome,this.sea)
    this.terrain=terrain(mode,scene,mask,this.weather)
    this.foliage=new Foliage(scene,mode)
    const shadow=this.sun.shadow
    Object.assign(shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:235})
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias=.033
    shadow.bias=-.00019
  }
  // Plan once before actor culling. A throttled frame still samples the
  // previous mirror texture but does not need a reflected set of actors.
  willReflect(webgl:T.WebGLRenderer,camera:T.PerspectiveCamera,high:boolean,time:number){
    const show=this.sea.material.uniforms.reflectScene
    show.value=false
    const p=camera.position
    if(!high||!this.shores.length||p.y<=.075||p.y>95||!webgl.extensions.has('EXT_color_buffer_float'))return false
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    if(!this.shores.some(b=>b.distanceToPoint(p)<138&&this.frustum.intersectsBox(b)))return false
    show.value=true
    // Keep the 30 Hz cadence phase-locked to match time. Comparing a raw
    // delta with 1/30 drops whole frames to rounding at 30, 60 and 90 fps.
    return time<this.reflectedAt||Math.floor(time*30+1e-6)!==Math.floor(this.reflectedAt*30+1e-6)
  }
  reflect(webgl:T.WebGLRenderer,camera:T.PerspectiveCamera,high:boolean,time:number,
    refresh=this.willReflect(webgl,camera,high,time)){
    if(!refresh)return
    const uniforms=this.sea.material.uniforms
    if(!this.mirror){
      const mirror=this.mirror=new Reflector(undefined,{textureWidth:576,textureHeight:320,multisample:0,clipBias:.001})
      mirror.rotation.x=-Math.PI/2
      mirror.updateMatrixWorld()
      uniforms.mirror.value=mirror.getRenderTarget().texture
      uniforms.projection.value=(mirror.material as T.ShaderMaterial).uniforms.textureMatrix.value
    }
    this.reflectedAt=time
    // The water mesh is already in world coordinates. The Reflector has its
    // own rotation to define the horizontal clip plane; undo it for lookup.
    const mirror=this.mirror
    this.sea.visible=false
    try{
      mirror.onBeforeRender(webgl,this.scene,camera,mirror.geometry,mirror.material as T.Material,null!)
      uniforms.projection.value.multiply(this.clip.copy(mirror.matrixWorld).invert())
    }finally{
      this.sea.visible=true
    }
  }
  environment(webgl:T.WebGLRenderer,active:boolean){
    if(active&&!this.reflections&&this.alps.image&&this.sky.image&&webgl.extensions.has('EXT_color_buffer_float')){
      // Bake the sky alone. Reflections stay stable as nearby objects change LOD.
      const probe=new T.Scene()
      const dome=this.dome.clone()
      dome.position.set(0,0,0)
      probe.add(dome)
      const pmrem=new T.PMREMGenerator(webgl)
      this.reflections=pmrem.fromScene(probe,0,.5,2200,{size:128})
      pmrem.dispose()
    }
    this.scene.environment=active?this.reflections?.texture??null:null
  }
  animate(eye:T.Vector3,clock:number,shadows:boolean,distance:number,high:boolean,seed:number,level:ShadowLevel|undefined,s:State,foliageAnchor?:{x:number;z:number}) {
    this.weather.animate(eye,clock,seed)
    const cover=this.weather.cloud.value
    this.sun.intensity=(this.dusk?4.57:3.72)-cover*2.96
    this.scene.environmentIntensity=(this.dusk?.55:.7)*(1.-.42*cover)
    this.ambient.intensity=(this.scene.environment?1.32:1.83)-cover*.31
    this.terrain.setQuality(high,shadows,level)
    this.terrain.update(eye,high?310:220,s)
    this.foliage.update(eye,clock,high,this.weather.wetness.value,s.terrainCuts,foliageAnchor)
    this.sea.material.uniforms.time.value=clock
    this.dome.position.copy(eye)
    this.dome.material.uniforms.time.value=clock
    const under=eye.y<0
    this.dome.material.uniforms.submerged.value=under
    const island=this.sea.material.fog
    this.fog.color.setHex(under ? 0x00686f : this.dusk?0xd1b7a1:island?0xc5d7df:0xd4e2e2)
    if(!under)this.fog.color.multiplyScalar(1.-cover*.37)
    this.fog.density=under ? .142 : (1.+cover*.6)*T.MathUtils.lerp((island?1.29:1.44)/Math.max(distance,140),
      island?.00112:.00167,T.MathUtils.smoothstep(eye.y,28,62))
    if(this.dusk)this.fog.density=Math.max(this.fog.density,.0072)
    const target=this.sun.target.position
    this.sun.castShadow=shadows&&level!=='off'&&!under&&eye.y<65
    const resolution=level==='low'?512:level==='high'||!level&&high?2048:1024
    // Moving the projected light in whole texels avoids shadow crawl on static surfaces.
    const step=72/resolution
    target.set(eye.x,eye.y-1.5,eye.z)
    for(const axis of [this.lightRight,this.lightUp]){
      const distance=target.dot(axis)
      target.addScaledVector(axis,Math.round(distance/step)*step-distance)
    }
    this.sun.position.copy(target).add(this.sunOffset)
    if(this.sun.shadow.mapSize.x!==resolution) {
      this.sun.shadow.normalBias=.016+step*.34
      this.sun.shadow.radius=resolution===2048?2.1:1.22
      this.sun.shadow.mapSize.setScalar(resolution)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map=null
    }
  }
  dispose(){
    this.terrain.dispose()
    this.mirror?.dispose()
    this.reflections?.dispose()
    this.sun.shadow.dispose()
    this.alps.dispose()
    this.sky.dispose()
    this.sea.material.uniforms.wave.value.dispose()
  }
}
