import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Pitch=Readonly<{h:number;a:number;c:number}>
type Door=Readonly<{entry:Point;inside:Point;width:number}>
type Opening=readonly [mid:number,w:number,sill?:number,head?:number]
export type PochinkiHouse=CampHall&Readonly<{
  id:string;finish:'red-brown'|'blue-grey'|'ochre'|'grey-flat';bounds:Bounds;base:number;
  upper?:number;roof:CampHallBox;pitch?:Pitch;doors:readonly Door[]
}>
export type PochinkiDistrict=CampHall&Readonly<{
  centre:Point;bounds:Bounds;street:Bounds;houses:readonly PochinkiHouse[];courts:readonly Bounds[];
  paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Pochinki')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:x+centre.x,z:z+centre.z})
const rect=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
const ground=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight('br',p.x,p.z)}
export const exteriorPochinkiArea:Bounds=rect(-61,61,-74,-21.35)

type Plan=Readonly<{
  id:string;finish:PochinkiHouse['finish'];l:number;r:number;n:number;s:number;north:number;south:number;
  head:number;rise?:number;ridge?:number;porch:'north'|'south'
}>
// The authored street follows the north bench, not the district label
// that lies inside the existing regional road. Building heights and
// layouts are original and there is no inferred church or basement.
const plans:readonly Plan[]=[
  {id:'brick-stoop',finish:'red-brown',l:-55,r:-43,n:-44,s:-33.30,north:-48.8,south:-50.15,
    head:3.14,rise:1.30,ridge:.48,porch:'north'},
  {id:'yard-flats',finish:'grey-flat',l:-30,r:-12,n:-43.70,s:-29.52,north:-22.2,south:-22.6,
    head:3.51,porch:'south'},
  {id:'north-blue',finish:'blue-grey',l:-16.5,r:-.5,n:-68.50,s:-56,north:-9.35,south:-8,
    head:3.22,rise:1.67,ridge:.76,porch:'south'},
  {id:'garden-ochre',finish:'ochre',l:21,r:38,n:-44.10,s:-33.20,north:30,south:30.8,
    head:3.03,rise:1.54,ridge:.41,porch:'north'},
]

function house(p:Plan):PochinkiHouse{
  const {l,r,n,s}=p,w=r-l,d=s-n,flat=p.rise===undefined
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:Door[]=[]
  let low=Infinity,high=-Infinity
  for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
    const g=ground(l+w*i/24,n+d*j/24);low=Math.min(low,g);high=Math.max(high,g)
  }
  const base=high+.20,upper=base+p.head,cap=base+p.head*(flat?2:1),slab=.23,thick=.26
  const passage=flat?2.63:2.25
  function solid(kind:Kind,l:number,r:number,n:number,s:number,bottom:number,top:number){
    if(r<=l||s<=n||top<=bottom)return
    const group=kind==='floor'||kind==='foundation'||kind==='roof'?floors:walls
    group.push({kind,...rect(l,r,n,s),y:(bottom+top)*.5,h:top-bottom})
  }
  function face(axis:'x'|'z',at:number,a:number,b:number,y:number,top:number,
      holes:readonly Opening[],kind:Kind='wall',width=thick){
    const span=(lo:number,hi:number,bottom:number,top:number,k:Kind)=>{
      if(axis==='x')solid(k,lo,hi,at-width/2,at+width/2,bottom,top)
      else solid(k,at-width/2,at+width/2,lo,hi,bottom,top)
    }
    let left=a
    for(const [mid,w,sill=0,head=sill?2.38:2.56] of holes){
      const c=mid-w/2,d=mid+w/2
      span(left,c,y,top,kind);span(c,d,y,y+sill,'sill');span(c,d,y+head,top,'lintel');left=d
    }
    span(left,b,y,top,kind)
  }

  solid('foundation',l,r,n,s,low-.22,base)
  for(const side of ['north','south'] as const){
    const z=side==='north'?n:s,sign=side==='north'?-1:1,x=p[side]
    const width=passage+(side===p.porch?.85:.48),l=x-width/2,r=x+width/2
    const edge=z+sign*(side===p.porch?1.04:.61)
    solid('foundation',l,r,Math.min(z,edge),Math.max(z,edge),
      Math.min(ground(x,edge)-.23,base-.20),base)
    let length=1.50
    for(;length<5.4&&(base-ground(x,edge+sign*length))>.39*length;length+=.3){}
    const end=edge+sign*length,g=ground(x,end)
    stairs.push({...rect(l,r,Math.min(edge,end),Math.max(edge,end)),low:Math.min(base-.035,g+.022),high:base,
      up:sign<0?'z':'-z'})
    doors.push({entry:at(x,end+sign*.77),inside:at(x,z-sign*1.14),width:passage})
  }

  for(const level of flat?[base,upper]:[base]){
    const ceiling=(level===base&&flat?upper:cap)-slab
    for(const side of ['north','south'] as const){
      const door:Opening=[p[side],passage,level===base?0:1.03]
      const windows:Opening[]=[l+w*.22,l+w*.77].filter(x=>Math.abs(x-p[side])>passage*.5+1.6)
        .map(x=>[x,flat?2.83:2.47,.95])
      face('x',side==='north'?n+thick/2:s-thick/2,l,r,level,ceiling,[...windows,door].sort((a,b)=>a[0]-b[0]))
    }
    for(const wall of [l+thick/2,r-thick/2])
      face('z',wall,n+thick,s-thick,level,ceiling,[[n+d*.25,2.22,.94],[n+d*.74,2.40,.99]])
  }

  if(flat){
    const x=-16.55,u=1.38,z1=-40.95,z2=-33.37
    solid('floor',l,x-u,n,s,upper-slab,upper)
    solid('floor',x+u,r,n,s,upper-slab,upper)
    solid('floor',x-u,x+u,n,z1,upper-slab,upper)
    solid('floor',x-u,x+u,z2,s,upper-slab,upper)
    stairs.push({...rect(x-u,x+u,z1,z2),low:base,high:upper,up:'z'})
    for(const a of [x-u-.085,x+u+.085])face('z',a,z1,z2,upper,upper+.86,[],'rail',.14)
    face('x',z1-.10,x-u-.16,x+u+.16,upper,upper+.86,[],'rail',.14)
    for(const y of [base,upper]){
      const top=(y===base?upper:cap)-slab
      face('z',-25.02,n+.28,s-.28,y,top,[[-39.9,2.55],[-32.65,2.57]],'partition',.18)
      solid('sill',-29.12,-27.4,-38.42,-36.9,y,y+.75)
    }
    // Asymmetric little parapet at the visible roof edge. The normal
    // walking route stops on the second floor, not on the roof.
    face('x',n-.29,l-.24,r+.23,cap,cap+.79,[],'rail',.16)
    face('z',l-.22,n-.28,n+3.8,cap,cap+.79,[],'rail',.16)
  }else{
    const split=l+w*(p.id==='north-blue'?.31:.68)
    face('z',split,n+.27,s-.27,base,cap-slab,[[n+d*.47,2.45]],'partition',.18)
    const i=p.porch==='north'?n-.61:s+.61,x=p[p.porch]
    solid('roof',x-2.25,x+2.25,i-.72,i+.72,base+2.52,base+2.76)
    for(const a of [x-1.92,x+1.92]){
      const z=i+(p.porch==='north'?-.48:.48)
      solid('column',a-.13,a+.13,z-.13,z+.13,ground(a,z)-.12,base+2.52)
    }
    if(p.id==='brick-stoop')
      solid('sill',l+.65,l+2.4,n+2.15,n+3.58,base,base+.76)
  }
  solid('roof',l-.38,r+.38,n-.33,s+.34,cap-slab,cap)
  const roof=floors.at(-1)!
  const pitch=p.rise===undefined?undefined:{
    h:p.rise,a:roof.w>=roof.d?(roof.w-roof.d)/2+(p.ridge??0):0,
    c:roof.w<roof.d?(roof.d-roof.w)/2+(p.ridge??0):0}
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const b of [...walls,...floors,...stairs]){
    x0=Math.min(x0,b.x-b.w/2);x1=Math.max(x1,b.x+b.w/2);z0=Math.min(z0,b.z-b.d/2);z1=Math.max(z1,b.z+b.d/2)
  }
  return {id:p.id,finish:p.finish,base,upper:flat?upper:undefined,roof,pitch,doors,entry:doors[0].entry,
    bounds:{x:(x0+x1)*.5,z:(z0+z1)*.5,w:x1-x0,d:z1-z0},walls,floors,stairs}
}

function buildDistrict():PochinkiDistrict{
  const houses=plans.map(house),street=rect(-57,57,-52,-46.5),entry=at(46,-32)
  const walls=houses.flatMap(h=>h.walls)
  const courts=[rect(-30,-10.65,-29.52,-22.60),rect(38,43,-45.6,-35.1),rect(-19,1.6,-56.1,-52.0)]
  // Low garden fragments leave the old topography and the two return
  // gates intact. Each course follows the grade of its own little yard.
  function yardWall(l:number,r:number,n:number,s:number,h:number){
    const g=ground((l+r)*.5,(n+s)*.5),p=rect(l,r,n,s)
    walls.push({kind:'rail',...p,y:g+(h-.20)*.5,h:h+.20})
  }
  yardWall(-29.72,-26.05,-24.35,-24.08,.84)
  yardWall(-19.32,-12.48,-24.35,-24.08,.89)
  yardWall(-29.71,-29.42,-28.70,-24.31,.74)
  yardWall(41.72,42.02,-44.25,-41.15,.78)
  yardWall(41.72,42.02,-37.10,-35.18,.90)
  yardWall(38.13,41.72,-35.49,-35.20,.73)
  const paving=[street,rect(43.55,48.45,-49.25,-31.1),rect(-58,-55.4,-48.7,-40.4),
    rect(-50.8,-46.8,-46.9,-44),rect(-24.8,-19.9,-46.7,-43.7),rect(28,32,-46.8,-44.1),...courts]
  const clearings=[...houses.map(h=>h.bounds),...paving]
  const waypoints=[
    entry,at(46,-49.25),at(22,-49.25),at(-9,-49.25),at(-31,-49.25),
    at(-57,-49.25),at(-57,-43.6),at(-63.176,-6.170),at(39.040,10.531),entry,
  ]
  return {centre,bounds:rect(-58,58,-73,-22),street,houses,courts,paving,clearings,entry,waypoints,walls,
    floors:houses.flatMap(h=>h.floors),stairs:houses.flatMap(h=>h.stairs)}
}

let town:PochinkiDistrict|undefined
export function exteriorPochinki():PochinkiDistrict{return town??=buildDistrict()}
export function exteriorPochinkiArrival(){return {...exteriorPochinki().entry,yaw:0}}
export function exteriorPochinkiRoofHeight(b:CampHallBox,x:number,z:number){
  if(b.kind!=='roof')return
  const pitch=exteriorPochinki().houses.find(h=>h.roof===b)?.pitch
  if(!pitch)return
  const {h,a,c}=pitch,w=b.w/2,d=b.d/2
  return b.y+b.h/2+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
