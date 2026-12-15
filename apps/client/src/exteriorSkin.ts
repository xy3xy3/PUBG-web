import {rozhokTerracesTint} from './exteriorRozhok.js'
import {pochinkiSouthGroundTint} from './exteriorPochinki.js'
import * as T from 'three'
import {exteriorBlueprint,exteriorBridgeHeight,exteriorActiveBridges,exteriorActiveRoads,exteriorHeight,exteriorQuarryRockMask,exteriorTileSize as side,type ExteriorBridge} from '@rift/game'
import {quarrySurface} from './exteriorQuarry.js'
import {Batch,random} from './scene/geometry.js'
import {hallShadow,hallTreeOverlap,type HallSite} from './exteriorHall.js'
import type {Island} from './exteriorGrid.js'
import {isLocalRiver,paiNanShadow} from './exteriorRiverTown.js'
import {bootcampYardTint} from './exteriorBootcampArt.js'
import {paradiseGroundTint} from './exteriorParadiseTone.js'
import {schoolGroundTint} from './exteriorSchool.js'
import {ruinsGroundTint} from './exteriorRuins.js'
import {docksGroundTint} from './exteriorDocks.js'

export type Copse=Array<{x:number,y:number,z:number,h:number,angle:number}>

// Keep the footprint coupled to the base of the tapered stem in exteriorTrees.
export const stemRatio=.019
export const treeWidth=(map:Island,h:number)=>h*(map==='sanhok'?.87:.54)
export function stemTouchesDeck(b:ExteriorBridge,x:number,z:number,radius:number){
  const u=x-b.x,v=z-b.z
  const across=Math.max(0,Math.abs(u*b.dz-v*b.dx)-b.width*.5)
  const beyond=Math.max(0,Math.abs(u*b.dx+v*b.dz)-b.length*.5)
  return across*across+beyond*beyond<=radius*radius
}

// R: signed verge distance; G: crown contact and directional shade. The
// atlas has a fixed texel size (~4 m) and no per-frame writes or readbacks.
type CoverSite=HallSite&{paleTracks?:readonly {x:number,z:number,w:number,d:number}[]}
export function landCover(map:Island,...sites:(CoverSite|undefined)[]){
  const extent=exteriorBlueprint[map].extent,n=extent===8000?2048:1024,scale=n/extent
  const data=new Uint8Array(n*n*2)
  const col=(w:number)=>Math.floor(w*scale+n/2)
  for(const {width,points} of exteriorActiveRoads(map))for(let j=1;j<points.length;j++){
    const {x,z}=points[j-1],dx=points[j].x-x,dz=points[j].z-z
    const length=Math.hypot(dx,dz),steps=Math.ceil(length*scale)
    if(!length)continue
    // Rasterize only a small moving window, even on long diagonal roads.
    const pad=Math.ceil((width/2+10)*scale)+1
    let last=-1
    for(let k=0;k<=steps;k++){
      const x0=col(x+dx*k/steps),z0=col(z+dz*k/steps)
      const key=z0*n+x0
      if(key===last)continue
      last=key
      for(let v=Math.max(0,z0-pad);v<=Math.min(n-1,z0+pad);v++){
        for(let u=Math.max(0,x0-pad);u<=Math.min(n-1,x0+pad);u++){
          const a=(u+.5-n/2)/scale-x,b=(v+.5-n/2)/scale-z
          const t=Math.max(0,Math.min(1,(a*dx+b*dz)/(length*length)))
          const dist=Math.sqrt((a-dx*t)**2+(b-dz*t)**2)
          const i=2*(n*v+u)
          data[i]=Math.max(data[i],Math.min(255,128+(width/2-dist)*14))
        }
      }
    }
  }
  const count=extent/side,tropic=map==='sanhok',decks=exteriorActiveBridges(map)
  const forest:Copse[]=[],cleared=sites.flatMap(site=>site?.cleared??[])
  for(let i=0;i<count*count;i++){
    const trees:Copse=[],rng=random(0x56738+i*137)
    const x0=(i%count-count/2)*side,z0=(Math.floor(i/count)-count/2)*side
    forest.push(trees)
    for(let k=0;k<(tropic?145:102);k++){
      const x=x0+side*rng(),z=z0+side*rng()
      const density=.45*Math.sin(.024*x+.013*z)+.31*Math.sin(.06*z-.037*x)+.24*Math.cos(.011*x-.026*z)
      if(rng()>(tropic?.65:.46)+density*.84)continue
      const u=col(x),v=col(z)
      if(data[2*(v*n+u)]>48)continue
      const y=exteriorHeight(map,x,z)
      if(y<2.4||y>133)continue
      // Consume the angle before rejecting a tree: don't relocate its neighbours.
      const h=(tropic?7:8)+rng()*10,angle=rng()*Math.PI
      const radius=treeWidth(map,h)*stemRatio
      if(decks.some(b=>stemTouchesDeck(b,x,z,radius)))continue
      if(hallTreeOverlap(cleared,x,z,treeWidth(map,h)*.5+1))continue
      if(tropic&&exteriorQuarryRockMask(x,z)>.53)continue
      trees.push({x,y,z,h,angle})
      // Soft oblique shade extends away from the high north-west sun.
      const ox=x*scale+n/2-.5+h*scale*.4,oz=z*scale+n/2-.5+h*scale*.22
      const w=h*scale*.32+.5
      for(let j=Math.max(0,v-2);j<=Math.min(n-1,v+4);j++)for(let l=Math.max(0,u-2);l<=Math.min(n-1,u+5);l++){
        const dx=l-ox,dz=j-oz,d=((dx+.56*dz)**2*.42+(dz-.56*dx)**2)/(w*w)
        const index=2*(j*n+l)+1
        data[index]=Math.max(data[index],212*(1-d))
      }
    }
  }
  // Wash a few Camp Alpha yard/approach metres into the existing
  // world-space verge channel. It follows tile height and does not claim
  // asphalt, collide, change tree placement, or require another sampler.
  // The regional lane value is always stronger than this dry verge.
  for(const site of sites)for(const b of site?.paleTracks??[]){
    const fringe=3.2
    const left=Math.max(0,col(b.x-b.w*.5-fringe)),right=Math.min(n-1,col(b.x+b.w*.5+fringe))
    const top=Math.max(0,col(b.z-b.d*.5-fringe)),bottom=Math.min(n-1,col(b.z+b.d*.5+fringe))
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const x=(i+.5-n/2)/scale,z=(j+.5-n/2)/scale
      const d=Math.max(Math.abs(x-b.x)-b.w*.5,Math.abs(z-b.z)-b.d*.5)
      const worn=Math.max(0,Math.min(1,(fringe-d)/(fringe+1.25)))
      const fleck=Math.sin(x*1.83+z*.456)*4
      const k=2*(j*n+i)
      data[k]=Math.max(data[k],Math.round((109+fleck)*worn))
    }
  }
  const mask=new T.DataTexture(data,n,n,T.RGFormat)
  mask.magFilter=mask.minFilter=T.LinearFilter
  mask.needsUpdate=true
  return {mask,forest}
}

// Bridge deck tops use the same metres, centre and local axes as walker
// contact. Nothing raises the water bed to draw a crossing.
export function bridges(map:Island){
  const batch=new Batch()
  for(const b of exteriorActiveBridges(map)){
    const angle=Math.atan2(b.dx,b.dz)
    const box=(color:number,u:number,h:number,v:number,w:number,d:number,l:number)=>
      batch.box(color,b.x+u*b.dz+v*b.dx,b.y+h,b.z-u*b.dx+v*b.dz,w,d,l,0,angle)
    if(b.id==='sanhok-painan-north'||b.id==='sanhok-painan-south'){
      const stone=b.id==='sanhok-painan-north'
      const panels=Math.ceil(b.length/(stone?.96:.78)),step=b.length/panels
      for(let i=0;i<panels;i++){
        const a=-b.length*.5+i*step,e=a+step,m=(a+e)*.5
        const lo=exteriorBridgeHeight(b,a)-b.y,hi=exteriorBridgeHeight(b,e)-b.y
        const h=(lo+hi)*.5,tilt=Math.atan2(lo-hi,step),span=Math.hypot(step,lo-hi)
        const deck=stone?[0x989182,0xa39b8b,0x9d9587][i%3]:[0x84745f,0x8d7c68,0x766758,0x93826f][i%4]
        const slab=stone?.28:.19
        // Rotate about the top centre so both shared curve samples align.
        const centre=m-Math.sin(tilt)*slab*.5
        batch.box(deck,b.x+centre*b.dx,b.y+h-Math.cos(tilt)*slab*.5,b.z+centre*b.dz,b.width,slab,span+.004,tilt,angle)
        for(const side of [-1,1]){
          const edge=side*(b.width*.5-.09),x=b.x+edge*b.dz+m*b.dx,z=b.z-edge*b.dx+m*b.dz
          batch.box(stone?0xb1aa98:0x786552,x,b.y+h+(stone?.75:.81),z,stone?.133:.113,stone?.128:.095,span+.007,tilt,angle)
          if(!stone)batch.box(0x625445,x,b.y+h+.44,z,.075,.064,span+.005,tilt,angle)
        }
      }
      const spaces=Math.ceil(b.length/(stone?1.77:2.63))
      for(let i=0;i<=spaces;i++){
        const v=(b.length-.28)*(i/spaces-.5),h=exteriorBridgeHeight(b,v)-b.y
        for(const side of [-1,1])box(stone?0xa49e90:0x6c5b4d,side*(b.width*.5-.09),h+(stone?.375:.405),v,stone?.143:.113,stone?.77:.83,.14)
      }
      for(const v of [-.29,0,.29].map(v=>v*b.length)){
        const h=exteriorBridgeHeight(b,v)-b.y
        if(!stone)box(0x5b4d40,0,h-.24,v,b.width+.06,.24,.23)
        for(const sign of [-1,1]){
          const u=sign*b.width*.33,x=b.x+u*b.dz+v*b.dx,z=b.z-u*b.dx+v*b.dz
          const base=exteriorHeight(map,x,z)-b.y-.095
          const top=h-(stone?.15:.20)
          if(top>base+.05)box(stone?0x827d70:0x605447,u,(top+base)*.5,v,stone?.26:.18,top-base,stone?.48:.24)
        }
      }
      continue
    }
    if(b.lift){
// Timber boards follow the same arched support as the walker.
      // Short, sloped slabs keep a continuous deck; narrow dark seams and
      // varied stains convey planking without dozens of extra materials.
      const count=Math.ceil(b.length/2.18),segment=b.length/count
      for(let i=0;i<count;i++){
        const a=-b.length/2+i*segment,c=a+segment,mid=(a+c)*.5
        const lo=exteriorBridgeHeight(b,a)-b.y,hi=exteriorBridgeHeight(b,c)-b.y
        const h=(lo+hi)*.5,tilt=Math.atan2(lo-hi,segment),span=Math.hypot(segment,hi-lo)
        const timber=[0x88755e,0x8d7b65,0x9b866b,0x796958,0xa18a6e][i*7%5]
        batch.box(timber,b.x+mid*b.dx,b.y+h-.116,b.z+mid*b.dz,b.width,.23,span+.002,tilt,angle)
        for(const side of [-1,1]){
          const edge=side*(b.width*.5-.10),x=b.x+edge*b.dz+mid*b.dx,z=b.z-edge*b.dx+mid*b.dz
          batch.box(0x635244,x,b.y+h+.86,z,.16,.13,span+.012,tilt,angle)
        }
      }
      for(let s=-b.length/2+.12;s<=b.length/2;s+=2.85){
        const y=exteriorBridgeHeight(b,s)-b.y
        for(const side of [-1,1])box(0x716051,side*(b.width*.5-.10),y+.39,s,.14,.91,.16)
      }
      for(let s=-b.length*.43;s<b.length*.47;s+=10){
        const deck=exteriorBridgeHeight(b,s)-b.y
        box(0x534738,0,deck-.36,s,b.width,.31,.32)
        for(const side of [-1,1]){
          const q=side*b.width*.38
          const bed=exteriorHeight(map,b.x+q*b.dz+s*b.dx,b.z-q*b.dx+s*b.dz)-b.y-.66
          box(0x5f5144,q,(bed+deck-.31)/2,s,.31,Math.max(.4,deck-bed-.31),.33)
        }
      }
      continue
    }
    box(0x66645e,0,-.50,0,b.width,1,b.length)
    for(const sign of [-1,1]){
      const edge=sign*(b.width/2-.18)
      box(0x9d9d91,edge,.13,0,.36,.26,b.length)
      box(0x777c76,edge,.89,0,.13,.18,b.length)
      box(0x504e47,edge,-.74,0,.43,1.13,b.length)
      box(0xd7c9a6,edge*.87,.018,0,.12,.036,b.length)
      for(let v=-b.length/2;v<b.length/2;v+=6)box(0x777c76,edge,.5,v,.13,.82,.16)
    }
    const spans=Math.max(2,Math.ceil(b.length/68))
    for(let j=1;j<spans;j++){
      const v=b.length*(j/spans-.5)
      box(0x77786f,0,-1.64,v,b.width,1.3,3.6)
      for(const sign of [-1,1])box(0x858377,sign*b.width*.31,-29,v,1.7,54,2.4)
    }
    for(let v=-b.length/2+3;v<b.length/2-2;v+=12)box(0xbfb89f,0,.017,v,.14,.035,4)
  }
  return batch.mesh(new T.MeshLambertMaterial({vertexColors:true}))
}

const finish=`
  #include <colorspace_fragment>
`
const vertexShader=`
  varying vec3 world,normalW;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz; normalW=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`

// Samplers must be selected statically on WebGL. Rename the exact local
// symbols for each district without adding a pass or a terrain mesh.
const district=(s:string,id:string)=>s.replace(/\b(sunHeight|sunOrigin|sunSize|sunSpan|sunStep|courtyard|occluded|inShade)\b/g,'$1'+id)
const localSun=(site:HallSite|undefined,id:string)=>site?
  Object.fromEntries(Object.entries(site.uniforms).map(([key,value])=>[district(key,id),value])):{}

type StreetSite=HallSite&{street:{x:number,z:number,w:number,d:number}}
type ActivitySite=HallSite&{activity:{x:number,z:number,w:number,d:number}}
export function islandSkin(map:Island,mask:T.Texture,depth:T.Texture,site?:HallSite,town?:HallSite,resort?:HallSite,
  docks?:HallSite,cave?:HallSite,north?:StreetSite,pochinki?:StreetSite,bravo?:HallSite,charlie?:HallSite,mylta?:HallSite,khao?:HallSite,novo?:HallSite,mongnai?:HallSite,primorsk?:HallSite,kampong?:HallSite,hospital?:HallSite,sahmee?:HallSite,myltaTown?:HallSite,tatMok?:HallSite,prison?:ActivitySite,lakawi?:HallSite,shelter?:HallSite,tambang?:HallSite,bootcampSide?:HallSite,schoolEast?:HallSite,ruins?:HallSite,pochinkiSouth?:HallSite,rozhokTerraces?:HallSite){
  const loader=new T.TextureLoader()
  const assets=new Set<T.Texture>()
  const load=(name:string)=>{
    const tex=loader.load('/art/'+name+'.jpg')
    tex.colorSpace=T.SRGBColorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=2
    assets.add(tex)
    return {value:tex}
  }
  const common={span:{value:exteriorBlueprint[map].extent},fogTint:{value:new T.Color(0xc8d6dc)},
    density:{value:.00045},tropic:{value:map==='sanhok'?1:0},clock:{value:0},sky:load('sky')}
  const haze=`
    varying vec3 world,normalW;
    uniform float span,tropic,density,clock;
    uniform sampler2D sky;
    uniform vec3 fogTint;
    vec3 air(vec3 color){
      vec3 d=cameraPosition-world;
      return mix(fogTint,color,exp(-dot(d,d)*density*density));
    }
  `
  const quarry=map==='sanhok'?quarrySurface():undefined
  if(quarry)assets.add(quarry.mask)
  const stoneCut:Record<string,T.IUniform>=quarry?{quarryMask:{value:quarry.mask},quarryRect:{value:quarry.rect}}:{}
  const street=north?.street
  const lane:Record<string,T.IUniform>=street?
    {northLane:{value:new T.Vector4(street.x,street.z,street.w*.5,street.d*.5)}}:{}
  const little=pochinki?.street
  const littleLane:Record<string,T.IUniform>=little?
    {pochinkiLane:{value:new T.Vector4(little.x,little.z,little.w*.5,little.d*.5)}}:{}
  const cover={mask:{value:mask},turf:load('aerial_grass_rock_diff_1k'),
    grit:load('gravelly_sand_diff_1k'),stone:load('rocky_terrain_02_diff_1k')}
  const rotated=isLocalRiver(town)?town:undefined
  const ground=(site:HallSite|undefined,clay=false,slate=false,court?:ActivitySite['activity'],salt=false,trail=false,
    river:HallSite|undefined=rotated?undefined:town,perimeter?:HallSite,schoolTone=false,ruinsTone=false,docksTone=false)=>new T.ShaderMaterial({
    uniforms:{...common,...site?.uniforms,...localSun(river,'River'),...localSun(resort,'Garden'),
      ...localSun(cave,'Cave'),...localSun(perimeter,'BootcampSide'),...localSun(north,'North'),...lane,...localSun(pochinki,'Pochinki'),...littleLane,...stoneCut,...cover,
      ...court&&{activity:{value:new T.Vector4(court.x,court.z,court.w*.5,court.d*.5)}},
      ...isLocalRiver(river)&&{riverCentre:{value:new T.Vector2(river.localRiver.x,river.localRiver.z)},
        riverAxes:{value:new T.Vector4(river.localRiver.ux,river.localRiver.uz,river.localRiver.vx,river.localRiver.vz)}}},
    vertexShader,
    fragmentShader:haze+(site?hallShadow:'')+(river?district(isLocalRiver(river)?paiNanShadow:hallShadow,'River'):'')+
      (isLocalRiver(river)?'uniform vec2 riverCentre; uniform vec4 riverAxes;':'')+
      (resort?district(hallShadow,'Garden'):'')+(cave?district(hallShadow,'Cave'):'')+
      (perimeter?district(hallShadow,'BootcampSide'):'')+
      (north?district(hallShadow,'North')+'uniform vec4 northLane;':'')+
      (pochinki?district(hallShadow,'Pochinki')+'uniform vec4 pochinkiLane;':'')+`
      uniform sampler2D mask,turf,grit,stone;
      ${court?'uniform vec4 activity;':''}
      ${quarry?'uniform sampler2D quarryMask; uniform vec4 quarryRect;':''}
      void main(){
        vec2 xz=world.xz;
        vec2 atlas=texture2D(mask,xz/span+.5).rg;
        vec3 n=normalize(normalW);
        float slope=1.-n.y;
        vec3 cover=texture2D(turf,xz/317.).rgb;
        vec3 grain=texture2D(grit,xz/8.).rgb;
        vec3 rock=texture2D(stone,xz/16.+world.y*.033).rgb;
        vec3 grass=texture2D(turf,mat2(.8,.6,-.6,.8)*xz/22.).rgb;
        float growth=smoothstep(.024,.189,cover.g);
        vec3 dry=mix(vec3(.16,.105,.045),vec3(.064,.127,.037),tropic);
        vec3 green=mix(vec3(.072,.102,.036),vec3(.027,.081,.026),tropic);
        vec3 base=mix(dry,green,growth)*(.48+3.2*grass.g)*(.76+1.6*cover.g);
        float change=clamp((grain.r-.16)*2.,-.33,.36);
        float cliff=smoothstep(.023,.16,slope+change*.038);
        base=mix(base,rock*vec3(.82,.82,.78),cliff);
        float beach=1.-smoothstep(.35,3.3,world.y+.92*change+6.*slope);
        base=mix(base,grain*vec3(1.2,1.07,.88)*(.5+.5*smoothstep(.1,.83,world.y)),beach);
        ${quarry?`
          vec2 q=(xz-quarryRect.xy)/quarryRect.zw;
          if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){
            float cut=texture2D(quarryMask,q).r;
            if(cut>.008){
              // Real mesa and cut walls, using the terrain mesh normal.
              // Expose ochre strata on faces and yellow silt on the floor.
              vec2 face=vec2((xz.x+xz.y*.73)/10.,world.y/7.);
              vec3 strata=texture2D(stone,face).rgb;
              vec3 pointNormal=normalize(cross(dFdx(world),dFdy(world)));
              float incline=max(slope*.84,1.-abs(pointNormal.y));
              // Strata breathe in and out with the stone texture. They are
              // not concentric stripes around a generated pillar.
              float grains=smoothstep(.03,.20,strata.r+grain.r*.17);
              float vein=world.y*.35+strata.g*1.6+xz.y*.006-xz.x*.011;
              float band=1.-.19*smoothstep(.38,.68,fract(vein))*(1.-smoothstep(.12,.46,fwidth(vein)));
              // Pale chalk/gravel toes break the orange walls into discontinuous
              // benches. The scalar pit mask remains the only spatial envelope.
              float debris=smoothstep(.29,.72,grains*.67+clamp(grain.r*1.7,0.,1.)*.33);
              float lowBench=1.-smoothstep(5.4,8.6,world.y+(strata.r-.11)*3.1);
              float chipped=smoothstep(.34,.78,grains*.42+abs(dot(n.xz,vec2(.78,-.62)))*.58);
              vec3 sand=mix(vec3(.168,.145,.105),vec3(.215,.202,.164),debris)*(.78+grain.r*1.4);
              vec3 warm=(vec3(.108,.044,.033)+strata*vec3(.79,.48,.35))*band*(.77+.35*grains);
              vec3 pale=(vec3(.151,.146,.125)+strata*vec3(.70,.68,.61))*(.85+.30*debris);
              vec3 cutRock=mix(warm,pale,clamp(lowBench*(.44+.28*debris)+chipped*.29,0.,.85));
              float wall=smoothstep(.033,.245,incline+change*.051);
              vec3 pit=mix(sand,cutRock,wall);
              base=mix(base,pit,cut);
            }
          }`:''}
        float road=atlas.r+change*.042;
        vec3 lane=mix(vec3(.075,.071,.062),vec3(.205,.115,.062),tropic)*(.6+2.1*grain.r);
        base=mix(base,grain*.66,smoothstep(.30,.53,road)*.78);
        base=mix(base,lane,smoothstep(.435,.535,road));
        // Fine road dust, canopy occlusion and sun share the existing draw.
        vec3 lit=base*(1.-atlas.g*.55)*(.44+.99*max(dot(n,normalize(vec3(-.74,1.,-.47))),0.));
        ${site?`
          vec2 patchUV=(xz-sunOrigin.xz)/sunSize;
          if(all(greaterThan(patchUV,vec2(0.)))&&all(lessThan(patchUV,vec2(1.)))){
            // Blend fine concrete grit, ochre fill, and the ungraded verges.
            // The companion shadow channel lights the ground and buildings
            // consistently without a second mesh or a shadow render pass.
            float pad=texture2D(sunHeight,patchUV).g;
            ${clay?`
            // Local laterite: broken grass margins on the original slope,
            // with real openings in the gallery's projected shadow.
            float stain=texture2D(turf,xz*.063).r;
            float fringe=clamp(.71*change+1.7*(grass.g-.11)+1.31*(stain-.12),-.42,.38);
            float wear=pad+fringe;
            float amount=smoothstep(.0,.20,pad)*smoothstep(.26,.92,wear)*(1.-smoothstep(.10,.40,road));
            vec3 soil=mix(vec3(.235,.082,.034),vec3(.365,.162,.078),growth);
            soil*=clamp(.48+2.45*grain.r+.85*rock.r,.47,1.42);
            float weed=smoothstep(.17,.29,grass.g+.55*stain-.31*change);
            lit=mix(lit,soil,amount*(.96-.49*weed));
            float reach=1.-smoothstep(510.,600.,length(cameraPosition-vec3(courtyard.x,16.,courtyard.y)));
            if(reach>0.)lit*=1.-.59*reach*inShade(world,n);
            `:`
            float amount=smoothstep(.17,.84,pad+change*.36);
            float weather=smoothstep(.05,.25,cover.r);
            ${slate?`float wet=smoothstep(.073,.212,grain.r*.78+rock.r*.49);
            vec3 apron=mix(vec3(.127,.126,.115),vec3(.176,.177,.163),weather)*(.61+.54*wet);
            apron=mix(apron,grain*.84,.44*smoothstep(.13,.28,grass.g));
            `:`vec3 apron=grain*mix(vec3(1.36,1.07,.78),vec3(1.07,.97,.84),weather)*(.68+.43*growth);`}
            ${site&&'bootcampSurface' in site?bootcampYardTint:schoolTone?schoolGroundTint:ruinsTone?ruinsGroundTint:docksTone?docksGroundTint:
              'pochinkiSouthSurface' in site?pochinkiSouthGroundTint:
              'rozhokTerracesSurface' in site?rozhokTerracesTint:salt?`
              // The diffuse bed remains visible in the distant LOD
              // where bounded shallow film meshes are released.
              float oldRoad=1.-smoothstep(.13,.41,road);
              float dryBank=smoothstep(.30,1.12,world.y)*oldRoad;
              float washed=smoothstep(.42,.68,pad)*dryBank;
              float darkBed=smoothstep(.71,.94,pad)*dryBank;
              float dustness=smoothstep(.057,.261,grain.g+.23*rock.g);
              vec3 silt=mix(vec3(.173,.160,.130),vec3(.248,.229,.183),dustness);
              vec3 damp=mix(vec3(.075,.069,.054),vec3(.126,.112,.087),dustness);
              lit=mix(lit,apron*vec3(1.10,.96,.81),amount*.72*dryBank);
              lit=mix(lit,silt,washed*.87);
              lit=mix(lit,damp,darkBed*.94);
            `:trail?`
              // Thin worn gravel on the native hillside, not a widened road.
              float oldRoad=1.-smoothstep(.10,.40,road);
              float worn=smoothstep(.13,.70,pad+.32*change)*smoothstep(.012,.135,pad)*oldRoad;
              float stones=smoothstep(.08,.24,rock.r+.27*grain.g);
              vec3 track=mix(grain*vec3(.92,.78,.63)*.97,vec3(.169,.154,.129),.43*stones);
              float tufts=smoothstep(.13,.268,grass.g+.32*cover.g);
              lit=mix(lit,track,worn*(.78-.41*tufts));
            `:`lit=mix(lit,apron,amount*(1.-.48*road));`}
            ${court?`
            // Mark the worn public recreation pad in the ground material,
            // antialiased at distance. Keep the original road atlas intact.
            vec2 q=abs(xz-activity.xy),playing=activity.zw-vec2(1.28,1.01);
            vec2 edge=q-playing;
            vec2 pixel=clamp(fwidth(xz),vec2(.015),vec2(.65));
            vec2 paintEdges=1.-smoothstep(vec2(.043),vec2(.076)+pixel,abs(edge));
            vec2 inBounds=1.-smoothstep(vec2(.06),vec2(.12)+pixel,edge);
            float boundary=max(paintEdges.x*inBounds.y,paintEdges.y*inBounds.x);
            float mid=(1.-smoothstep(.029,.074+pixel.x,q.x))*inBounds.y;
            float arc=(1.-smoothstep(.03,.071+length(pixel),abs(length(q)-1.43)));
            float intact=smoothstep(.035,.18,dot(rock,vec3(.43,.39,.18))+.32*grass.g);
            float detail=1.-smoothstep(.14,.63,max(pixel.x,pixel.y));
            float ink=max(max(boundary,mid*.82),arc*.82)*(.15+.50*intact)*detail;
            lit=mix(lit,vec3(.258,.244,.207),ink*amount*(1.-smoothstep(.11,.4,road)));
            `:''}
            lit*=1.-.62*inShade(world,n)${(schoolTone||ruinsTone||docksTone||'pochinkiSouthSurface' in site||'rozhokTerracesSurface' in site)?'*(1.-smoothstep(.13,.405,road))':''};
            `}
          }`:''}
        ${perimeter?`
          vec2 sideUV=(xz-sunOriginBootcampSide.xz)/sunSizeBootcampSide;
          if(all(greaterThan(sideUV,vec2(0.)))&&all(lessThan(sideUV,vec2(1.)))){
            float pad=texture2D(sunHeightBootcampSide,sideUV).g;
            ${bootcampYardTint}
            lit*=1.-.51*inShadeBootcampSide(world,n);
          }
        `:''}
        ${river?`
          ${isLocalRiver(river)?`
            vec2 dv=xz-riverCentre;
            vec2 localXZ=vec2(dot(dv,riverAxes.xy),dot(dv,riverAxes.zw));
            vec3 riverPoint=vec3(localXZ.x,world.y,localXZ.y);
            vec3 riverNormal=vec3(dot(n.xz,riverAxes.xy),n.y,dot(n.xz,riverAxes.zw));
          `:`vec2 localXZ=xz; vec3 riverPoint=world,riverNormal=n;`}
          vec2 riverUV=(localXZ-sunOriginRiver.xz)/sunSizeRiver;
          if(all(greaterThan(riverUV,vec2(0.)))&&all(lessThan(riverUV,vec2(1.)))){
            float dryBank=smoothstep(.29,1.07,world.y);
            float silt=smoothstep(.15,.83,texture2D(sunHeightRiver,riverUV).g+change*.31);
            vec3 packed=grain*vec3(1.26,1.00,.76)*(.69+.37*growth);
            lit=mix(lit,packed,dryBank*silt*(1.-smoothstep(.16,.53,road)));
            lit*=1.-.51*inShadeRiver(riverPoint,riverNormal);
          }`:''}
        ${resort?`
          vec2 gardenUV=(xz-sunOriginGarden.xz)/sunSizeGarden;
          if(all(greaterThan(gardenUV,vec2(0.)))&&all(lessThan(gardenUV,vec2(1.)))){
            ${'paradiseSurface' in resort?paradiseGroundTint:`
            float verge=smoothstep(.12,.91,texture2D(sunHeightGarden,gardenUV).g+change*.68);
            lit=mix(lit,grain*vec3(.99,.93,.73),.77*verge*(1.-road));`}
            lit*=1.-.57*inShadeGarden(world,n);
          }`:''}
        ${cave?`
          vec2 caveUV=(xz-sunOriginCave.xz)/sunSizeCave;
          if(all(greaterThan(caveUV,vec2(0.)))&&all(lessThan(caveUV,vec2(1.)))){
            float exposure=texture2D(sunHeightCave,caveUV).g;
            float bank=smoothstep(.06,.92,exposure+change*.55);
            float shadow=inShadeCave(world,n);
            float reach=1.-smoothstep(510.,600.,length(cameraPosition-vec3(courtyardCave.x,10.,courtyardCave.y)));
            float sun=max(dot(n,normalize(vec3(-.74,1.,-.47))),0.);
            vec3 floorColor=mix(grain*vec3(1.23,1.07,.86),vec3(.069,.057,.049)+rock.g*.85,cliff);
            floorColor*=mix(vec3(.27,.35,.39),vec3(.5,.54,.52)+sun,smoothstep(.1,.96,1.-shadow*reach));
            lit=mix(lit,floorColor,bank*(1.-smoothstep(.17,.45,road)));
          }`:''}
        ${north?`
          vec2 northUV=(xz-sunOriginNorth.xz)/sunSizeNorth;
          if(all(greaterThan(northUV,vec2(0.)))&&all(lessThan(northUV,vec2(1.)))){
            // A local strip of worn paving follows the real terrain at all
            // LODs. No floating rectangles on slopes or edits to other roads.
            vec2 offset=abs(xz-northLane.xy);
            float dirt=smoothstep(.13,.94,texture2D(sunHeightNorth,northUV).g+.37*change);
            vec3 path=grain*vec3(1.12,.98,.81)*(.66+.41*growth);
            vec2 edge=offset-northLane.zw;
            float paving=1.-smoothstep(-.33,.23,edge.y+.34*change);
            paving*=1.-smoothstep(-5.8,-.06,edge.x+change*2.2);
            float shoulder=smoothstep(-.49,-.29,edge.y);
            float track=1.-smoothstep(.24,.53,abs(offset.y-.94));
            vec3 gritLane=vec3(.125,.112,.095)*(.64+2.1*grain.r)*(.96+shoulder*.43-.12*track);
            lit=mix(lit,path,dirt*(1.-.48*road));
            lit=mix(lit,gritLane,paving);
            float reach=1.-smoothstep(510.,600.,length(cameraPosition-vec3(courtyardNorth.x,11.,courtyardNorth.y)));
            lit*=1.-.56*reach*inShadeNorth(world,n);
          }`:''}
        ${pochinki?`
          vec2 townUV=(xz-sunOriginPochinki.xz)/sunSizePochinki;
          if(all(greaterThan(townUV,vec2(0.)))&&all(lessThan(townUV,vec2(1.)))){
            float oldRoad=1.-smoothstep(.30,.47,road);
            float dust=smoothstep(.15,.94,texture2D(sunHeightPochinki,townUV).g+.27*change);
            vec2 offset=abs(xz-pochinkiLane.xy);
            vec2 edge=offset-pochinkiLane.zw;
            float lane=1.-smoothstep(-.32,.33,edge.y+.41*change);
            lane*=1.-smoothstep(-4.2,.12,edge.x+change*2.);
            float shade=1.-smoothstep(510.,600.,length(cameraPosition-vec3(courtyardPochinki.x,45.,courtyardPochinki.y)));
            vec3 porch=grain*vec3(1.08,.98,.83)*(.62+.42*growth);
            vec3 gravel=mix(vec3(.111,.101,.091),vec3(.142,.124,.098),smoothstep(-.4,.20,edge.y))*(.57+2.15*grain.r);
            lit=mix(lit,porch,dust*oldRoad);
            lit=mix(lit,gravel,lane*oldRoad);
            if(shade>0.)lit*=1.-.55*shade*inShadePochinki(world,n);
          }`:''}
        gl_FragColor=vec4(air(lit),1.);
        `+finish+`
      }`
  })
  const land=ground(site)
  // Reuse the School texture slot on touched pages only; all default
  // pages/other Erangel charts still compile the same terrain shader.
  const schoolYard=(local:HallSite)=>ground(local,false,false,undefined,false,false,undefined,undefined,true)
  const schoolWestYard=map==='br'&&schoolEast&&site&&'schoolSurface' in site?schoolYard(site):undefined
  const schoolEastYard=map==='br'&&schoolEast?schoolYard(schoolEast):undefined
  const southCourt=map==='br'&&pochinkiSouth?ground(pochinkiSouth):undefined
  const rozhokPads=map==='br'&&rozhokTerraces?ground(rozhokTerraces):undefined
  const outerBootcamp=map==='sanhok'&&bootcampSide?ground(site,false,false,undefined,false,false,undefined,bootcampSide):undefined
  const dockYard=map==='sanhok'&&docks?ground(docks,false,false,undefined,false,false,undefined,undefined,false,false,true):undefined
  const oldStone=map==='sanhok'&&ruins?ground(ruins,false,false,undefined,false,false,undefined,undefined,false,true):undefined
  const paiNan=rotated?ground(site,false,false,undefined,false,false,rotated):undefined
  // The east yard occupies one isolated streamed page. Rebind the distant
  // hall's existing chart slot *on that page only*, leaving the overview,
  // water, road atlas, other districts and sampler count untouched.
  const yard=map==='sanhok'&&bravo?ground(bravo,true):undefined
  const saddle=map==='sanhok'&&charlie?ground(charlie,true):undefined
  const apron=map==='br'&&mylta?ground(mylta):undefined
  const cove=map==='sanhok'&&khao?ground(khao,true):undefined
  const wharf=map==='br'&&novo?ground(novo,false,true):undefined
  const grove=map==='sanhok'&&mongnai?ground(mongnai,true):undefined
  const hamlet=map==='sanhok'&&kampong?ground(kampong,true):undefined
  const veranda=map==='sanhok'&&sahmee?ground(sahmee,true):undefined
  const loggingYard=map==='sanhok'&&tatMok?ground(tatMok,true):undefined
  const hillWard=map==='br'&&hospital?ground(hospital,false,true):undefined
  const pavilion=map==='br'&&prison?ground(prison,false,true,prison.activity):undefined
  const saltGround=map==='sanhok'&&lakawi?ground(lakawi,false,false,undefined,true):undefined
  const shelterGround=map==='br'&&shelter?ground(shelter,false,false,undefined,false,true):undefined
  const tambangYard=map==='sanhok'&&tambang?ground(tambang,true):undefined
  const townLane=map==='br'&&myltaTown?ground(myltaTown,false,true):undefined
  const parish=map==='br'&&primorsk?ground(primorsk,false,true):undefined
  function landAt(origin:{x:number,z:number}){
    if(paiNan&&rotated){
      const {x,z,w,d}=rotated.bounds,pad=13
      if(x-w*.5-pad<origin.x+side&&x+w*.5+pad>origin.x
        &&z-d*.5-pad<origin.z+side&&z+d*.5+pad>origin.z)return paiNan
    }
    if(yard&&bravo){
      const {x,z}=bravo.bounds
      if(x>=origin.x&&x<origin.x+side&&z>=origin.z&&z<origin.z+side)return yard
    }
    function touches(local:HallSite){
      const {x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
      return x<origin.x+side&&x+size>origin.x&&z<origin.z+side&&z+size>origin.z
    }
    // These charts can cross a page edge; only streamed terrain pages
    // that touch the chart use its apron/shadow, not the whole island.
    if(saddle&&charlie&&touches(charlie))return saddle
    if(apron&&mylta&&touches(mylta))return apron
    if(cove&&khao&&touches(khao))return cove
    if(wharf&&novo&&touches(novo))return wharf
    if(grove&&mongnai&&touches(mongnai))return grove
    if(hamlet&&kampong&&touches(kampong))return hamlet
    if(veranda&&sahmee&&touches(sahmee))return veranda
    if(loggingYard&&tatMok&&touches(tatMok))return loggingYard
    if(hillWard&&hospital&&touches(hospital))return hillWard
    if(townLane&&myltaTown&&touches(myltaTown))return townLane
    if(pavilion&&prison&&touches(prison))return pavilion
    if(saltGround&&lakawi&&touches(lakawi))return saltGround
    if(shelterGround&&shelter&&touches(shelter))return shelterGround
    if(tambangYard&&tambang&&touches(tambang))return tambangYard
    if(parish&&primorsk&&touches(primorsk))return parish
    if(dockYard&&docks&&touches(docks))return dockYard
    if(oldStone&&ruins&&touches(ruins))return oldStone
    if(southCourt&&pochinkiSouth&&touches(pochinkiSouth))return southCourt
    if(rozhokPads&&rozhokTerraces&&touches(rozhokTerraces))return rozhokPads
    if(schoolWestYard&&site&&touches(site))return schoolWestYard
    if(schoolEastYard&&schoolEast&&touches(schoolEast))return schoolEastYard
    if(outerBootcamp&&bootcampSide&&touches(bootcampSide))return outerBootcamp
    return land
  }
  // The original two giant Sanhok triangles can spuriously win depth
  // over a nearer dry bank at small framebuffers. Keep the same sea plane,
  // shader and one draw, with four planar cells instead of one.
  const seaSegments=map==='sanhok'?2:1
  const sea=new T.Mesh(new T.PlaneGeometry(48000,48000,seaSegments,seaSegments).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:{...common,...docks?.uniforms,depth:{value:depth},samples:{value:depth.image.width}},
    vertexShader,
    fragmentShader:haze+(docks?hallShadow:'')+`
      uniform sampler2D depth;
      uniform float samples;
      void main(){
        vec2 xz=world.xz;
        float metres=(texture2D(depth,xz/span*((samples-1.)/samples)+.5).r-.502)*42.;
        vec3 view=normalize(cameraPosition-world);
        // Remove waves smaller than the pixel footprint. Sampling the
        // reflection with unstable high frequencies produces moire in flight.
        float footprint=length(fwidth(xz));
        float ripple=(1.-smoothstep(.35,1.65,footprint))*sin(.53*xz.x+.77*xz.y+clock)*sin(.94*xz.y-.4*clock);
        float broad=(1.-smoothstep(1.5,7.,footprint))*sin(.105*xz.x+.023*xz.y+.47*clock)*cos(.19*xz.y+.076*xz.x);
        vec3 n=normalize(vec3(.018*ripple+.004*broad,1.,.009*broad-.005*ripple));
        vec3 ray=reflect(-view,n);
        vec3 clouds=texture2D(sky,vec2(atan(ray.z,ray.x)/6.283+.5,asin(clamp(ray.y,-1.,1.))/3.1416+.5)).rgb;
        vec3 nearWater=mix(vec3(.052,.17,.17),vec3(.032,.213,.198),tropic);
        vec3 farWater=mix(vec3(.012,.058,.094),vec3(.011,.091,.123),tropic);
        vec3 water=mix(nearWater,farWater,smoothstep(-1.,14.,metres+.42*broad));
        float fresnel=.09+.65*pow(1.-max(0.,dot(view,n)),4.);
        float glint=pow(max(0.,dot(ray,normalize(vec3(-.74,1.,-.47)))),126.);
        vec3 seaLight=mix(water,clouds,fresnel)+glint*vec3(.83,.74,.59);
        ${docks?`
          // Use the pier's own chart only under its footprint and down-sun
          // fringe. Fade out before the pier is released by the streamer.
          if(all(lessThan(abs(xz-courtyard.xy),courtyard.zw+vec2(9.)))){
            float reach=1.-smoothstep(510.,600.,length(cameraPosition-vec3(courtyard.x,4.,courtyard.y)));
            if(reach>0.)seaLight*=1.-.58*reach*inShade(world,vec3(0.,1.,0.));
          }`:''}
        gl_FragColor=vec4(air(seaLight),1.);
        `+finish+`
      }`
  }))
  const dome=new T.Mesh(new T.SphereGeometry(15000,32,16),new T.ShaderMaterial({
    uniforms:common,vertexShader,side:T.BackSide,depthWrite:false,
    fragmentShader:haze+`
      void main(){
        vec3 r=normalize(world-cameraPosition);
        vec3 color=texture2D(sky,vec2(atan(r.z,r.x)/6.283+.5,asin(clamp(r.y,-1.,1.))/3.1416+.5)).rgb;
        gl_FragColor=vec4(mix(fogTint,color,smoothstep(.015,.38,r.y)),1.);
        `+finish+`
      }`
  }))
  dome.renderOrder=2
  return {land,landAt,dome,sea,common,dispose(){
    for(const t of assets)t.dispose()
    land.dispose();southCourt?.dispose();rozhokPads?.dispose();dockYard?.dispose();oldStone?.dispose();schoolWestYard?.dispose();schoolEastYard?.dispose();outerBootcamp?.dispose();paiNan?.dispose();yard?.dispose();saddle?.dispose();apron?.dispose();cove?.dispose();wharf?.dispose();grove?.dispose();parish?.dispose();hamlet?.dispose();hillWard?.dispose();veranda?.dispose();townLane?.dispose();pavilion?.dispose();saltGround?.dispose();shelterGround?.dispose();tambangYard?.dispose()
    for(const mesh of [dome,sea]){mesh.geometry.dispose();mesh.material.dispose()}
  }}
}
