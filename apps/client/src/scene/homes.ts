import * as T from 'three'
import {windowOpening,type Box,type Building} from '@rift/game'
import type {DistrictBatch} from './architecture.js'
import {Batch,painted,random,tube} from './geometry.js'
import {windowTrim} from './windowTrim.js'
import {havenShop,shopPaint,shopRoof,shopAwning} from './havenShop.js'

// Original residential kit. Gameplay still owns every solid, stair and opening.
// The palette mixes faded painted render with natural clay and slate roofs.
const dark=0x343735,stone=0xe3dac5,zinc=0x637272,wood=0x584537
const clay=[0xa4533d,0xb56947,0x874839,0x995941]
const shutters=[0x486959,0x5d756e,0x435f78,0x7e5241]
const sides=[-1,1]
export function homePaint(b:Building){
  if(havenShop(b))return shopPaint
  const cottage=b.home==='cottage',apartment=b.levels>2
  return {
    base:(cottage?[0xe6d1a6,0xf3dfb4,0xbfd3bb,0xd8e3d4]:
      apartment?[0xe0dbca,0xd4d5cc,0xddcab1,0xb6c7c3]:[0xf7e3bd,0xf0d8bd,0xf2dece,0xe1e4d0])[b.seed%4],
    accent:shutters[(b.seed>>3)%4],
    roof:(cottage?[0x5c6f78,0xb6844b,0xa75b39,0x606564]:clay)[(b.seed>>2)%4]
  }
}

// One repeating, hand-drawn texture for the district; the slope and colour
// vary per house. No extra mesh per tile or per tile row.
export function roofMaterial(){
  const map=painted(256,256,ctx=>{
    const rng=random(9124)
    ctx.scale(.5,.5)
    ctx.fillStyle='#858585';ctx.fillRect(0,0,512,512)
    for(let j=0;j<8;j++)for(let i=-1;i<8;i++){
      const x=i*64+j%2*32,y=j*64
      const light=188+Math.round(rng()*60)
      const wave=ctx.createLinearGradient(x,y,x+64,y)
      for(const [u,t] of [[0,.6],[.1,1],[.19,.91],[.26,.76],[.83,.94],[1,.66]]){
        const c=Math.round(light*t)
        wave.addColorStop(u,'rgb('+c+','+c+','+c+')')
      }
      ctx.fillStyle=wave;ctx.fillRect(x,y,64,61)
      ctx.fillStyle='rgba(255,255,255,.46)';ctx.fillRect(x,y+58,64,3)
      ctx.fillStyle='rgba(0,0,0,.21)';ctx.fillRect(x,y,64,6)
      // Dust on the rolled edge, chips and aged patches stay in the baked
      // albedo. No extra textures, projected geometry or per-frame work.
      for(let k=0;k<40;k++){
        ctx.fillStyle=k%4?'rgba(53,45,36,.21)':'rgba(232,235,213,.34)'
        ctx.fillRect(x+rng()*58,y+rng()*58,1+rng()*5,1+rng()*4)
      }
      if(rng()<.26){
        ctx.fillStyle='rgba(71,74,60,.34)'
        ctx.fillRect(x+8+rng()*36,y+58,5+rng()*11,4)
      }
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(1/2.45,1/2.75)
  map.anisotropy=2
  return new T.MeshStandardMaterial({map,roughness:.89,vertexColors:true})
}

// Interpolate over the centres of the shared roof treads. The visible slope
// differs from walking support by at most half a tread, not a second roof.
export function roofProfile(b:Building){
  const layers=b.parts.filter(box=>box.kind==='roofSlope')
  if(!layers.length)return
  const low=layers[0],high=layers.at(-1)!
  const edge=low.y+low.h/2,ridge=high.y+high.h/2
  const run=(low.d-high.d)/2,rise=ridge-edge
  return {edge,ridge,run,rise,half:low.d/2,cap:high.d,width:low.w}
}
export function roofCover(b:Building,site:DistrictBatch){
  const p=roofProfile(b)
  if(!p)return
  if(havenShop(b))return shopRoof(b,site,p)
  const {edge,ridge,run,rise,half,cap,width}=p
  const {x,z}=b,{roof,base}=homePaint(b)
  const tiles=site.surfaces.get('tiles'),m=site.trim,f=site.fittings
  const length=Math.hypot(run,rise),angle=Math.atan2(rise,run)
  const shape=new T.Shape()
  shape.moveTo(-half,-.12);shape.lineTo(half,-.12);shape.lineTo(half,0)
  shape.lineTo(cap/2,rise);shape.lineTo(-cap/2,rise);shape.lineTo(-half,0);shape.closePath()
  const end=new T.ShapeGeometry(shape)
  for(const side of sides){
    const center=z+side*(half-run/2)
    tiles.box(roof,x,(edge+ridge)/2-.034,center,width,.074,length+.045,side*angle)
    m.box(dark,x,edge-.09,z+side*half,width+.07,.155,.093)
    site.surfaces.get('stucco').part(end,base,x+side*(b.w/2-.01),edge,z,1,1,1,0,side*Math.PI/2)
    const eave=x+side*width/2
    for(const direction of sides){
      m.box(wood,eave,(edge+ridge)/2-.082,z+direction*(half-run/2),.076,.19,length+.085,direction*angle)
    }
    const vent=x+side*(b.w/2+.019)
    m.box(wood,vent,edge+rise*.4,z,.073,.48,.79)
    for(let n=0;n<4;n++)f.box(dark,vent+side*.04,edge+rise*.4-.15+n*.1,z,.058,.049,.68)
  }
  end.dispose()
  m.box(roof,x,ridge-.034,z,width+.06,.096,cap)
  m.part(tube,roof,x,ridge+.025,z,.161,width+.1,.161,0,0,Math.PI/2)
}

export function facadeWindow(b:Building,sill:Box,site:DistrictBatch,accent:number){
  const {x,y,z,w,d,h}=sill
  const isSide=w<d,span=isSide?d:w,height=windowOpening(sill)
  const m=site.trim,f=site.fittings,apartment=b.levels>2
  for(const [i,t] of windowTrim(sill).entries()){
    m.box(i===0?stone:dark,t.x,t.y+t.h/2,t.z,t.w,t.h,t.d)
  }
  // Paint only the long solid edges; no bars or transoms in a vault opening.
  const normal=isSide?Math.sign(x-b.x):Math.sign(z-b.z)
  const frame=(color:number,u:number,v:number,width:number,tall:number,depth:number)=>{
    const offset=normal*(.15+depth*.5)
    f.box(color,x+(isSide?offset:u),y+h+v,z+(isSide?u:offset),
      isSide?depth:width,tall,isSide?width:depth)
  }
  const awning=!isSide&&normal===b.front&&havenShop(b)
  if(awning)shopAwning(b,sill,site)
  else frame(stone,0,.087+height,span+.34,.169,.099)
  for(const dir of sides){
    frame(stone,dir*(span/2+.077),height/2,.135,height,.067)
    if(!isSide&&!apartment&&normal===b.front&&!awning){
      const panel=dir*(span/2+.353)
      frame(dark,panel,height/2,.392,height,.073)
      // Replace the six flat stripes with bevelled louvres in the same
      // fittings batch. The outer lip is entirely outside the opening.
      for(let n=1;n<=6;n++)
        f.box(accent,x+panel,y+h+height*n/7,z+normal*.24,.345,height*.133,.044,-normal*.29)
    }
  }
}

export function facade(b:Building,site:DistrictBatch,accent:number){
  const {x,y,z,h,w,d,front,levels}=b
  const m=site.trim,f=site.fittings
  const height=h*levels,face=z+front*d/2,apartment=levels>2
  roofCover(b,site)
  for(const side of sides){
    const u=x+side*(w/2-.21)
    m.part(tube,zinc,u,y+height*.5,face+front*.218,.103,height,.103)
    for(let j=.57;j<height;j+=2.3)f.box(dark,u,y+j,face+front*.23,.143,.077,.15)
    if(apartment){
      m.box(accent,x+side*.767,y+(height+2.56)/2,face+front*.18,.205,height-2.56,.097)
      for(let level=1;level<levels;level++){
        const v=y+h*level
        m.box(stone,x,v-.18,z+side*(d/2+.16),w+.15,.158,.12)
        m.box(stone,x+side*(w/2+.022),v-.18,z,.115,.158,d+.36)
      }
    }
    // Pilasters flank the actual 1.9 m doorway, never narrowing it.
    m.box(stone,x+side*1.07,y+1.26,face+front*.157,.19,2.52,.142)
  }
  if(apartment){
    for(let j=1;j<levels;j++){
      const v=y+j*h+1.62
      m.box(accent,x,v,face+front*.164,1.32,2.81,.088)
      for(let n=-2;n<=2;n++)f.box(stone,x+n*.222,v,face+front*.214,.075,2.75,.082)
    }
  }
  m.box(stone,x,y+2.626,face+front*.268,2.56,.195,.534)
  f.box(dark,x,y+2.51,face+front*.342,.47,.08,.21)
  site.lamps.box(0xffe0a4,x,y+2.476,face+front*.342,.343,.046,.133)
  // Enamel plates, two painted numerals indexed by the stable plot seed.
  const plate=face+front*.19,serial=10+b.seed%90
  f.box(stone,x,y+3.054,plate,.652,.343,.062)
  f.box(0x334d5d,x,y+3.054,plate+front*.03,.6,.305,.027)
  const segments=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f]
  for(const dir of sides){
    const digit=dir<0?Math.floor(serial/10):serial%10
    const mask=segments[digit]
    for(const [i,[u,v]] of [[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]].entries()){
      if(mask&(1<<i))f.box(0xfaf5da,x+front*(dir*.102+u*.059),y+3.054+v*.055,
        plate+front*.047,u ? .026 : .139,u ? .127 : .024,.008)
    }
  }
  if(!apartment){
    m.box(accent,x,y+2.78,face+front*.305,2.68,.102,.655,.15*front)
  }
}

// Paired leaves retract into the jambs. Visible width never extends beyond
// the authoritative door box, including narrow buildings and reversed sites.
export function homeDoor(box:Box,material:T.Material,accent:number){
  const {w,h,d}=box,panels=new Batch()
  for(const sign of sides){
    const u=sign*w*.25
    panels.box(wood,u,h*.5,0,w/2-.012,h,d-.03)
    panels.box(accent,u,h*.5,0,w/2-.071,h-.084,d-.022)
    for(const normal of sides){
      const plane=normal*d*.5
      for(const row of [0,1]){
        const v=row===0 ? .54 : 1.74
        panels.box(dark,u,v,plane,w/2-.215,row===0 ? .79 : 1.01,.032)
        panels.box(accent,u,v,plane*1.08,w/2-.255,row===0 ? .731 : .955,.033)
      }
      panels.box(dark,sign*.125,1.107,plane,.074,.239,.049)
      panels.box(stone,sign*.171,1.163,plane*1.22,.141,.036,.039)
    }
  }
  const m=panels.mesh(material)
  m.position.copy(box)
  const pos=m.geometry.attributes.position
  if(pos instanceof T.BufferAttribute)pos.setUsage(T.DynamicDrawUsage)
  m.userData={halfWidth:w/2,baseX:Float32Array.from({length:pos.count},(_,i)=>pos.getX(i)),travel:0}
  return m
}
