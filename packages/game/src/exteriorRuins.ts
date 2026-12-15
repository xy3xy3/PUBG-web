import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Side=Door['side']
type Extent=readonly [number,number,number,number]
type Profile='barrel-x'|'barrel-z'|'dome'
type Group='main'|'outwork'
type Tone='stone'|'earth'
type Shaft=Readonly<{extent:Extent;up?:CampHallStair['up']}>
export type RuinsRelief=Readonly<{id:string;box:CampHallBox;profile:Profile;rise:number}>
export type RuinsPart=CampHall&Readonly<{
  id:string;group:Group;style:'arcade'|'stepped'|'bell'|'marker';bounds:Bounds;base:number
  upper?:number;doors:readonly Door[];roofPieces:readonly CampHallBox[];reliefs:readonly RuinsRelief[]
  gallery?:Readonly<{stairs:readonly CampHallStair[];landings:readonly Point[]}>
}>
export type StoneCourt=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;upper:number;parts:readonly RuinsPart[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Ruins')!
const centre={x:marker.east,z:marker.south} as const
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorRuinsArea=rect(-121,117,-48,101)
const coreExtent=[7,61,-12,28] as const
const deck=[8.1,59.9,-10.4,26.5] as const
const stairOpenings:readonly Shaft[]=[
  {extent:[16.68,19.60,-4.28,6.55],up:'z'},
  {extent:[50.30,53.27,9.18,19.40],up:'-z'},
]
const lightOpenings:readonly Shaft[]=[
  {extent:[25.15,28.72,-2.56,1.52]},
  {extent:[42.60,45.66,16.15,20.42]},
]
const daylight=lightOpenings.map(x=>rect(...x.extent))
const arrival=at(-4,8),focus=at(33.6,8.6),points=(p:readonly (readonly [number,number])[])=>p.map(([x,z])=>at(x,z))
const drape=(tone:Tone,p:readonly (readonly [number,number])[])=>({tone,outline:points(p)})
const pavingPolygons=[
  drape('stone',[[5.7,-13.2],[61.75,-13.1],[62.2,28.85],[55.6,30.3],[6.12,28.95]]),
  drape('earth',[[-22,11.7],[-12.4,5.5],[1.2,3.7],[4.85,4.3],[6,11.4],[1.1,13.9],[-8.2,11.8],[-19.4,15.3]]),
  drape('earth',[[47.8,-22.5],[54.1,-21.6],[57.0,-14.2],[49.0,-13.4],[46.2,-16.6]]),
  drape('earth',[[63.1,8.4],[73.6,8.15],[85.2,3.67],[86,9.15],[75.4,12.4],[66.5,13.33]]),
  drape('stone',[[85.25,-4.65],[109,-4.55],[109,20.56],[85.1,20.4]]),
  drape('stone',[[-110.2,-40.6],[-84.9,-40.5],[-84.8,-16.4],[-110.4,-16.5]]),
  drape('earth',[[-118,-16],[-108,-15],[-104.8,-10],[-105,3],[-102.7,13],[-106.1,15],[-110.2,6.1],[-109.6,-10],[-118.6,-13]]),
  drape('stone',[[-103.23,11.7],[-86.71,11.9],[-86.74,28.4],[-103.35,28.32]]),
]
const paths={
  west:points([[-47,10.007],[-39,10],[-28,13],[-15,13],[-7.9,10.2],[-4,8]]),
  north:points([[44,-27.96246],[49,-23],[53.15,-20],[53.15,-18.9]]),
  detachedEast:points([[94,-31.62099],[95,-23],[91,-14],[88,-8]]),
  outerWest:points([[-102,49.29272],[-106,38],[-110,31],[-107,24],[-105,16],[-106,9.8],[-107,-3.7],[-106,-9.85]]),
  outerNorthWest:points([[-151.04953,-23],[-137,-19],[-125,-17],[-117,-14],[-111,-12],[-106,-9.85]]),
}
const districts={
  core:rect(-9,72,-22,31),east:rect(76,111,-13,23),northwest:rect(-113,-82,-43,-7),
  southwest:rect(-111,-85,9,30),hill:rect(1.4,12.6,87.4,97),
}
const layout={centre,coreCentre:at(34,8),bounds:exteriorRuinsArea,districts,pavingPolygons,paths,arrival,focus,daylight}
export function exteriorRuinsLayout(){return layout}
export function exteriorRuinsFocus(){return focus}
export function exteriorRuinsArrival(){return {...arrival,yaw:Math.PI*.5}}

const partsByBox=new WeakMap<CampHallBox,RuinsRelief>()
type Builder=ReturnType<typeof builder>
const sides=['north','south','west','east'] as const
const dir:Record<Side,number>={north:-1,south:1,west:-1,east:1}
const up:Record<Side,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}
const xAxis=(side:Side)=>side==='east'||side==='west'
function scan(l:number,r:number,n:number,s:number){
  let low=Infinity,high=-Infinity
  const cols=Math.max(2,Math.ceil((r-l)/.64)),rows=Math.max(2,Math.ceil((s-n)/.64))
  for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
    const y=ground(l+(r-l)*i/cols,n+(s-n)*j/rows)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  return {low,high}
}
function foundation(g:Builder,l:number,r:number,n:number,s:number,y:number,low:number){
  if(y-low<2.18){g.solid('foundation',l,r,n,s,low-.23,y);return}
  // Sealed support sampled against the native earth. Short courses along
  // exposed sides keep local grade variation without an inaccessible void.
  const top=y-.39,h=.66
  g.solid('foundation',l,r,n,s,top,y)
  function course(a:number,b:number,c:number,d:number){
    g.solid('foundation',a,b,c,d,Math.min(top-.03,scan(a,b,c,d).low-.24),top)
  }
  course(l+h,r-h,n+h,s-h)
  for(const [a,b,c,d,axis] of [[l,l+h,n,s,1],[r-h,r,n,s,1],[l+h,r-h,n,n+h,0],[l+h,r-h,s-h,s,0]] as const){
    const size=axis?d-c:b-a,k=Math.ceil(size/4.18)
    for(let i=0;i<k;i++){
      const u=i/k,v=(i+1)/k
      if(axis)course(a,b,c+size*u,c+size*v);else course(a+size*u,a+size*v,c,d)
    }
  }
}
function approach(g:Builder,side:Side,edge:number,mid:number,w:number,top:number,inside:number){
  const x=xAxis(side),sgn=dir[side],a=mid-w*.5-.24,b=mid+w*.5+.24,stem=edge+sgn*.62
  const y=(u:number,v:number)=>x?ground(u,v):ground(v,u)
  const take=(u:number)=>Math.min(y(u,a),y(u,b),y(u,mid))
  const span=(p:number,q:number)=>x?[Math.min(p,q),Math.max(p,q),a,b] as const:[a,b,Math.min(p,q),Math.max(p,q)] as const
  const pos=(u:number)=>x?at(u,mid):at(mid,u)
  g.solid('foundation',...span(edge,stem),Math.min(take(stem)-.16,top-.13),top)
  let d=1.70
  for(;d<11.65&&top-take(stem+sgn*d)>.36*d;d+=.24){}
  const end=stem+sgn*d
  const raw=take(end)
  const low=Math.min(top-.035,raw+.025)
  g.run(...span(stem,end),low,top,up[side])
  g.doors.push({side,width:w,entry:pos(end+sgn*.72),inside:pos(inside)})
}
function bounds(g:Builder){
  const pieces=[...g.walls,...g.floors,...g.stairs]
  const l=Math.min(...pieces.map(b=>b.x-b.w*.5)),r=Math.max(...pieces.map(b=>b.x+b.w*.5))
  const n=Math.min(...pieces.map(b=>b.z-b.d*.5)),s=Math.max(...pieces.map(b=>b.z+b.d*.5))
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}
function pier(g:Builder,x:number,z:number,y:number,soffit:number,size:number){
  const r=size*.5,k=r+.125
  g.solid('sill',x-k,x+k,z-k,z+k,y,y+.29)
  g.solid('column',x-r,x+r,z-r,z+r,y+.29,soffit-.25)
  g.solid('lintel',x-k,x+k,z-k,z+k,soffit-.25,soffit)
}
function relief(g:Builder,id:string,ext:Extent,y:number,profile:Profile,rise:number){
  const box=g.solid('roof',...ext,y-.24,y)!
  const item={id,box,profile,rise}
  partsByBox.set(box,item)
  return item
}

function buildCore():RuinsPart{
  const g=builder(),raw=scan(...coreExtent),base=raw.high+.138,upper=base+3.79,slab=.48,soffit=upper-slab
  const [l,r,n,s]=deck
  foundation(g,...coreExtent,base,raw.low)
  approach(g,'west',coreExtent[0],8.0,5.16,base,12.65)
  approach(g,'north',coreExtent[2],53.15,4.44,base,-7.17)
  approach(g,'east',coreExtent[1],11.85,4.48,base,56.29)
  const apertures=[...stairOpenings,...lightOpenings]
  const cuts=[l,...apertures.flatMap(o=>[o.extent[0],o.extent[1]]),r].sort((a,b)=>a-b)
  const roofPieces:CampHallBox[]=[]
  const plate=(a:number,b:number,c:number,d:number)=>{
    const p=g.solid('roof',a,b,c,d,soffit,upper)
    if(p)roofPieces.push(p)
  }
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i]
    const gaps=apertures.map(p=>p.extent).filter(([l,r])=>l<b-.001&&r>a+.001).sort((p,q)=>p[2]-q[2])
    let z:number=n
    for(const [,,c,d] of gaps){plate(a,b,z,c);z=d}
    plate(a,b,z,s)
  }

  const wall=.74,faces:Record<Side,{at:number;from:number;to:number;open:readonly Opening[]}>={
    west:{at:l+wall*.5,from:n+wall,to:s-wall,open:[[-3.1,1.52,1.20,2.25],[8,5.16,0,2.85],[17.45,1.63,1.23,2.24]]},
    east:{at:r-wall*.5,from:n+wall,to:s-wall,open:[[-4.74,1.35,1.13,2.28],[3.4,1.22,1.04,2.16],[11.85,4.48,0,2.80],[21.05,1.47,1.14,2.23]]},
    north:{at:n+wall*.5,from:l,to:r,open:[[16.32,1.4,1.05,2.14],[27.51,1.58,1.15,2.21],[37.22,1.41,1.11,2.26],[53.15,4.44,0,2.82]]},
    south:{at:s-wall*.5,from:l,to:r,open:[[18.92,1.63,1.19,2.27],[33.62,1.55,1.10,2.25],[47.31,1.36,1.12,2.24]]},
  }
  for(const side of sides){
    const f=faces[side]
    g.face(xAxis(side)?'z':'x',f.at,f.from,f.to,base,soffit,f.open,'wall',wall)
  }
  for(const [x,z,w] of [[14.2,-6.4,.97],[22.35,-6.4,.93],[32.4,-6.4,.92],[40.7,-6.4,1.05],[48,-6.4,.96],
    [23.10,1.75,1.15],[32.7,1.58,.96],[41.8,2.35,.97],[14.51,18.54,1.10],[23.31,19.79,1.02],
    [33.55,21.02,1.03],[42.90,23.25,1.02],[54.67,23.7,.98]])pier(g,x,z,base,soffit,w)
  // A few low display ledges away from the true visitor aisle and stairs.
  g.solid('sill',30.2,34.2,-3.9,-2.25,base,base+.64)
  g.solid('sill',33.8,39.7,16.1,18.05,base,base+.58)
  g.solid('sill',13.1,15.3,11.38,13.56,base,base+.54)
  const stairs:CampHallStair[]=[],landings:Point[]=[]
  const rail=(a:number,b:number,c:number,d:number,h=.82)=>g.solid('rail',a,b,c,d,upper,upper+h)
  for(const {extent:[a,b,c,d],up} of stairOpenings){
    g.run(a,b,c,d,base,upper,up!)
    stairs.push(g.stairs.at(-1)!)
    rail(a-.16,a,c,d,.89);rail(b,b+.16,c,d,.89)
    if(up==='z')rail(a,b,c-.16,c,.89)
    else rail(a,b,d,d+.16,.89)
    landings.push(at((a+b)*.5,up==='z'?d+1.24:c-1.24))
  }
  for(const {extent:[a,b,c,d]} of lightOpenings){
    rail(a-.20,a,c,d);rail(b,b+.20,c,d)
    rail(a-.20,b+.20,c-.20,c);rail(a-.20,b+.20,d,d+.20)
  }
  // Surviving upper perimeter blocks are discontinuous but stay outside
  // the main circulation. The setbacks and contrasting eaves are real.
  for(const [a,b,c,d,h] of [
    [8.1,8.53,-10.4,1.52,1.01],[8.1,8.53,4.4,15.03,.88],[8.1,8.53,16.68,26.5,.94],
    [59.45,59.9,-10.4,4.1,.91],[59.45,59.9,8.18,26.5,1.04],
    [8.53,24.2,-10.4,-9.93,.91],[26.16,43.6,-10.4,-9.93,.72],[46.2,59.45,-10.4,-9.93,.82],
    [8.53,25.97,26.03,26.5,.94],[28.11,40.38,26.03,26.5,.74],[43.0,59.45,26.03,26.5,1.01],
  ])rail(a,b,c,d,h)
  // A closed original raised plinth and shallow curved upper relief.
  // Geometry and drop support use the same analytic arch, not a mesh
  // drawn above a still-flat plane.
  g.solid('sill',27.9,43.75,4.0,14.76,upper,upper+.62)
  g.solid('wall',28.75,42.88,4.66,14.12,upper+.62,upper+1.64)
  g.solid('sill',29.34,42.3,5.13,13.67,upper+1.64,upper+1.88)
  const reliefs=[relief(g,'central-stone-vault',[29.34,42.3,5.13,13.67],upper+2.12,'barrel-x',2.66)]
  return {id:'central-stone-arcade',group:'main',style:'arcade',bounds:bounds(g),base,upper,
    entry:arrival,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs,roofPieces,reliefs,gallery:{stairs,landings}}
}

type Outwork=Readonly<{id:string;style:RuinsPart['style'];extent:Extent;doors:readonly [Side,number,number][]}>
const outworks:readonly Outwork[]=[
  {id:'northwestern-stone-terrace',style:'stepped',extent:[-109.8,-85.4,-40.1,-16.9],doors:[['south',-100.3,3.87]]},
  {id:'western-small-fragment',style:'stepped',extent:[-103,-87,12,28],doors:[['west',18.35,3.14]]},
  {id:'eastern-rounded-stone',style:'bell',extent:[85.6,108.4,-4.1,20.1],doors:[['north',94.1,3.68],['west',7.27,3.54]]},
  {id:'distant-south-hill-marker',style:'marker',extent:[2.4,11.6,88.4,96],doors:[]},
]
function buildOutwork(p:Outwork):RuinsPart{
  const g=builder(),[l,r,n,s]=p.extent,{low,high}=scan(...p.extent)
  const base=high+(p.style==='marker'?.17:.16),x=(l+r)*.5,z=(n+s)*.5
  foundation(g,...p.extent,base,low)
  const edges:Record<Side,number>={west:l,east:r,north:n,south:s}
  for(const [side,mid,w] of p.doors){
    const edge=edges[side]
    approach(g,side,edge,mid,w,base,edge-dir[side]*1.38)
  }
  const roofPieces:CampHallBox[]=[],reliefs:RuinsRelief[]=[]
  if(p.style==='bell'){
    g.solid('sill',x-5.65,x+5.65,z-5.2,z+5.2,base,base+.53)
    g.solid('wall',x-4.55,x+4.55,z-4.15,z+4.15,base+.53,base+1.52)
    const cap=relief(g,'eastern-stone-bell',[x-4.31,x+4.31,z-3.91,z+3.91],base+1.76,'dome',2.10)
    reliefs.push(cap)
    g.solid('sill',l+1.25,l+3.48,s-5.8,s-2.53,base,base+.43)
  }else if(p.style==='marker'){
    g.solid('sill',x-2.9,x+2.9,z-2.6,z+2.6,base,base+.46)
    g.solid('wall',x-2.19,x+2.19,z-1.71,z+1.71,base+.46,base+1.32)
    reliefs.push(relief(g,'southern-broken-cap',[x-2.1,x+2.1,z-1.59,z+1.59],base+1.56,'barrel-z',.87))
  }else if(p.id==='northwestern-stone-terrace'){
    g.solid('sill',x-7.27,x+3.90,z-4.23,z+4.72,base,base+.51)
    g.solid('wall',x-6.72,x-1.10,z-3.74,z+4.12,base+.51,base+1.72)
    g.solid('wall',x-1.10,x+3.51,z-3.70,z+2.05,base+.51,base+1.12)
    roofPieces.push(g.solid('roof',x-6.61,x-1.22,z-3.63,z+4.01,base+1.72,base+1.97)!)
    g.solid('sill',r-4.6,r-1.55,n+3.03,n+5.09,base,base+.68)
  }else{
    g.solid('wall',r-5.35,r-2.17,n+3.17,n+11.55,base,base+1.08)
    g.solid('sill',r-4.99,r-2.53,n+3.42,n+7.98,base+1.08,base+1.32)
    g.solid('sill',l+5.22,l+8.22,s-4.09,s-2.22,base,base+.54)
  }
  return {id:p.id,group:'outwork',style:p.style,bounds:bounds(g),base,entry:g.doors[0]?.entry??at(x,z),
    doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs,roofPieces,reliefs}
}

let parts:readonly RuinsPart[]|undefined
export function exteriorRuinsParts(){return parts??=[buildCore(),...outworks.map(buildOutwork)]}
let court:StoneCourt|undefined
export function exteriorRuins():StoneCourt{
  if(!court){
    const parts=exteriorRuinsParts(),main=parts[0]
    court={centre,bounds:exteriorRuinsArea,base:main.base,upper:main.upper!,entry:arrival,parts,
      walls:parts.flatMap(p=>p.walls),floors:parts.flatMap(p=>p.floors),stairs:parts.flatMap(p=>p.stairs)}
  }
  return court
}
export function exteriorRuinsReliefTop(box:CampHallBox,x:number,z:number):number|undefined{
  // This also supports renderer queries made before the first move.
  exteriorRuinsParts()
  const shape=partsByBox.get(box)
  if(!shape)return
  const u=Math.abs(x-box.x)/(box.w*.5),v=Math.abs(z-box.z)/(box.d*.5)
  const k=shape.profile==='barrel-x'?1-v*v:shape.profile==='barrel-z'?1-u*u:1-u*u-v*v
  return box.y+box.h*.5+shape.rise*Math.sqrt(Math.max(0,k))
}
