import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Side=Door['side']
type Extent=readonly [number,number,number,number]
type Group='warehouse'|'apron'|'berth'
type Tone='concrete'|'earth'
type Finish='grey-corrugate'|'red-corrugate'|'salt-grey'|'concrete'|'tidal-timber'
type DoorPlan=readonly [Side,number,number]
type HeightDoor=Door&Readonly<{level:number}>
export type DocksBerth=Readonly<{
  id:string;outline:readonly Point[];bounds:Bounds;deck:number
  shoreHead:Point;dryFoot:Point;inside:Point;wetStep:CampHallStair;wetJourney:readonly Point[]
  deckPieces:readonly CampHallBox[];rails:readonly CampHallBox[]
}>
export type DocksPart=CampHall&Readonly<{
  id:string;group:Group;finish:Finish;base:number;bounds:Bounds;doors:readonly HeightDoor[]
  roofPieces:readonly CampHallBox[];berth?:DocksBerth
  tier?:Readonly<{north:number;south:number;walk:readonly Point[]}>
}>
export type HarborWalk=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;lower:number;parts:readonly DocksPart[]
  berths:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[]
}>

const anchor=exteriorAnchors('sanhok').find(a=>a.name==='Docks')!
const centre={x:anchor.east,z:anchor.south} as const
const {at,rect,ground,builder}=campBuilder(centre)
const arrival=at(10,-33),focus=at(42.2,-17.6),lower=3.35
export const exteriorDocksArea=rect(-68,90,-102,55)
const points=(v:readonly (readonly [number,number])[])=>v.map(([x,z])=>at(x,z))
const outline=(l:number,r:number,n:number,s:number)=>points([[l,n],[r,n],[r,s],[l,s]])
const paths={
  apron:points([[-12.8,-99],[-11.1,-92],[-10.7,-81],[-12,-73],[-13.7,-59],[-9.05,-52.8],[-8.25,-48.5],
    [-8.3,-31.2],[-14.4,-25.6],[-22,-21],[-24.8,-14.8],[-25.1,-8],[-26,8.25],[-31.8,16.4],[-36.6,24.1]]),
  cargoEntry:points([[9.92647,-39.09314],[1.4,-42.2],[-4.4,-46.1],[-8.25,-48.5]]),
  northShore:points([[9.92647,-39.09314],[16.8,-42.6],[25.8,-47.7],[31.5,-49.2],[33.45,-50.5]]),
  southShore:points([[9.92647,-39.09314],[10,-33],[8.0,-20],[3.0,-9],[-3.9,3.8],[-7.9,12.5],[-7.25,16]]),
}
const drape=(tone:Tone,outline:readonly Point[])=>({tone,outline})
function ribbon(line:readonly Point[],width:readonly number[]){
  function edge(sign:number){
    return line.map((p,i)=>{
      const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)]
      const x=b.x-a.x,z=b.z-a.z,m=sign*width[i]*.5/Math.hypot(x,z)
      return {x:p.x-z*m,z:p.z+x*m}
    })
  }
  return [...edge(1),...edge(-1).reverse()]
}
const pavingPolygons=[
  drape('concrete',ribbon(paths.apron,[3.15,3.3,3.9,5.2,5.8,4.8,4.9,5.8,6.2,6.1,5.8,6.1,6.3,5.4,4.6])),
  drape('earth',ribbon(paths.northShore.slice(1),[3.4,3.4,3.8,4.4])),
  drape('earth',ribbon(paths.southShore.slice(2),[3.35,3.55,4.3,4.5,4.8])),
  drape('concrete',outline(-25.2,-19.5,-58.4,-54.9)),drape('concrete',outline(-39.7,-31.6,2.1,5.7)),
]
export function exteriorDocksArrival(){return {...arrival,yaw:Math.PI}}
export function exteriorDocksFocus(){return focus}

type Builder=ReturnType<typeof builder>
const xAxis=(s:Side)=>s==='west'||s==='east'
const dir:Record<Side,number>={west:-1,east:1,north:-1,south:1}
const up:Record<Side,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}
const sides=['north','south','east','west'] as const
const edges=([l,r,n,s]:Extent):Record<Side,number>=>({west:l,east:r,north:n,south:s})
function scan(l:number,r:number,n:number,s:number){
  let low=Infinity,high=-Infinity
  const nx=Math.max(2,Math.ceil((r-l)/.83)),nz=Math.max(2,Math.ceil((s-n)/.83))
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const y=ground(l+(r-l)*i/nx,n+(s-n)*j/nz)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  return {low,high}
}
function dryBase(g:Builder,l:number,r:number,n:number,s:number,y:number,low:number){
  if(y-low<2.11){g.solid('foundation',l,r,n,s,low-.22,y);return}
  // No enclosed void beneath these raised halls. Terrain-contact
  // courses hold the downhill edge without one giant detached block.
  const h=.54,bottom=y-.38
  g.solid('foundation',l,r,n,s,bottom,y)
  function course(a:number,b:number,c:number,d:number){
    g.solid('foundation',a,b,c,d,Math.min(bottom-.03,scan(a,b,c,d).low-.24),bottom)
  }
  course(l+h,r-h,n+h,s-h)
  for(const [a,b,c,d,axis] of [[l,l+h,n,s,1],[r-h,r,n,s,1],[l+h,r-h,n,n+h,0],[l+h,r-h,s-h,s,0]] as const){
    const length=axis?d-c:b-a,N=Math.ceil(length/4.0)
    for(let i=0;i<N;i++){
      const u=length*i/N,v=length*(i+1)/N
      if(axis)course(a,b,c+u,c+v);else course(a+u,a+v,c,d)
    }
  }
}
function dryDoor(g:Builder,side:Side,edge:number,mid:number,w:number,top:number):HeightDoor{
  const sx=xAxis(side),sgn=dir[side],lo=mid-w*.5-.26,hi=mid+w*.5+.26,lip=edge+sgn*.61
  const h=(u:number,v:number)=>sx?ground(u,v):ground(v,u)
  const native=(u:number)=>Math.min(h(u,lo),h(u,mid),h(u,hi))
  const cut=(a:number,b:number)=>sx?[Math.min(a,b),Math.max(a,b),lo,hi] as const:[lo,hi,Math.min(a,b),Math.max(a,b)] as const
  const pos=(u:number)=>sx?at(u,mid):at(mid,u)
  g.solid('foundation',...cut(edge,lip),Math.min(top-.16,native(lip)-.18),top)
  let d=1.60
  for(;d<10.95&&top-native(lip+sgn*d)>.365*d;d+=.24){}
  const end=lip+sgn*d
  g.run(...cut(lip,end),Math.min(top-.04,native(end)+.024),top,up[side])
  const door={side,width:w,entry:pos(end+sgn*.79),inside:pos(edge-sgn*1.14),level:top}
  g.doors.push(door)
  return door
}
function hallFace(g:Builder,e:Extent,side:Side,base:number,top:number,ds:readonly DoorPlan[],doorHead=3.28){
  const [l,r,n,s]=e,sx=xAxis(side),axis=sx?'z':'x',w=.26,at=edges(e)[side]-dir[side]*w*.5
  const from=sx?n+w:l,to=sx?s-w:r,len=to-from
  const doors=ds.filter(d=>d[0]===side).map(([,mid,w])=>[mid,w,0,doorHead] as const)
  const count=Math.max(2,Math.floor(len/7))
  const windows:Opening[]=Array.from({length:count},(_,i)=>[from+len*(i+.72)/(count+.46),Math.min(len/count*.49,3.15),1.47,3.36])
  const holes=[...doors,...windows.filter(([c,w])=>doors.every(([u,ww])=>Math.abs(u-c)>(w+ww)*.5+.5))].sort((a,b)=>a[0]-b[0])
  g.face(axis,at,from,to,base,top,holes,'wall',w)
}
function bounds(g:Builder){
  const items=[...g.walls,...g.floors,...g.stairs]
  const a=Math.min(...items.map(p=>p.x-p.w*.5)),b=Math.max(...items.map(p=>p.x+p.w*.5))
  const c=Math.min(...items.map(p=>p.z-p.d*.5)),d=Math.max(...items.map(p=>p.z+p.d*.5))
  return {x:(a+b)*.5,z:(c+d)*.5,w:b-a,d:d-c}
}
function roof(g:Builder,e:Extent,top:number){
  return g.solid('roof',...e,top-.26,top)!
}
function warehouse(id:string,finish:Finish,e:Extent,doors:readonly DoorPlan[],head:number):DocksPart{
  const g=builder(),{low,high}=scan(...e),base=high+.147,cap=base+head
  dryBase(g,...e,base,low)
  const ports=doors.map(([side,mid,w])=>dryDoor(g,side,edges(e)[side],mid,w,base))
  for(const side of sides)hallFace(g,e,side,base,cap-.26,doors)
  const [l,r,n,s]=e
  for(const [x,z] of [[l+2.4,n+2.1],[r-1.84,s-2.36]])
    g.solid('column',x-.20,x+.20,z-.20,z+.20,base,cap-.26)
  const shape=roof(g,e,cap)
  return {id,group:'warehouse',finish,base,bounds:bounds(g),doors:ports,roofPieces:[shape],
    walls:g.walls,floors:g.floors,stairs:g.stairs,entry:ports[0].entry}
}
function southernHall():DocksPart{
  // One long warehouse reads as two terraced halves above the existing
  // native slope. The two genuine levels join across a short interior ramp.
  const [l,r,n,s]=[-64.5,-39.5,-23.5,17.5],q=-1.25,g=builder()
  const A=[l,r,n,q] as const,B=[l,r,q,s] as const,a=scan(...A),b=scan(...B)
  const nY=a.high+.14,sY=b.high+.14,nCap=nY+4.65,sCap=sY+4.24
  dryBase(g,...A,nY,a.low);dryBase(g,...B,sY,b.low)
  const nDoors:readonly DoorPlan[]=[['east',-11.86,4.3],['west',-14.82,3.21]]
  const sDoors:readonly DoorPlan[]=[['east',5.1,4.05],['south',-49.55,3.29]]
  const ports=[...nDoors.map(([s,c,w])=>dryDoor(g,s,edges(A)[s],c,w,nY)),
    ...sDoors.map(([s,c,w])=>dryDoor(g,s,edges(B)[s],c,w,sY))]
  for(const side of ['north','west','east'] as const)hallFace(g,A,side,nY,nCap-.26,nDoors)
  for(const side of ['south','west','east'] as const)hallFace(g,B,side,sY,sCap-.26,sDoors)
  const x=-51.89,w=3.42,d=Math.max(3.1,Math.abs(nY-sY)*3.98)
  const opening:readonly Opening[]=[[x,w+.15,0,2.97]]
  const top=Math.min(nCap,sCap)-.26,topFloor=Math.max(nY,sY)
  g.face('x',q,l+.26,r-.26,topFloor,top,opening,'partition',.20)
  if(nCap>sCap)g.solid('wall',l,r,q-.20,q,top,nCap-.26)
  else g.solid('wall',l,r,q,q+.20,top,sCap-.26)
  // Restore the short side-wall end courses at the stepped joint;
  // they face outside the hall, never the open centre aisle.
  for(const x of [l+.13,r-.13])g.solid('wall',x-.13,x+.13,q-.255,q+.255,topFloor,top)
  if(nY>=sY)g.run(x-w*.5,x+w*.5,q,q+d,sY,nY,'-z')
  else g.run(x-w*.5,x+w*.5,q-d,q,nY,sY,'z')
  const walk=[at(x,q-d-1.02),at(x,q+d+1.02)]
  const roofPieces=[roof(g,A,nCap),roof(g,B,sCap)]
  return {id:'south-tiered-hall',group:'warehouse',finish:'red-corrugate',base:nY,bounds:bounds(g),tier:{north:nY,south:sY,walk},
    doors:ports,roofPieces,walls:g.walls,floors:g.floors,stairs:g.stairs,entry:ports[0].entry}
}
function apron():DocksPart{
  const g=builder()
  for(const [x,z,w,d,H] of [[-24.8,-71.71,3.8,1.69,1.02],[-19.42,-60.74,2.61,1.54,.91],
    [-19.29,-58.75,2.70,1.61,.63],[-32.0,-24.57,3.12,1.71,.74],[-41.38,20.2,3.24,1.86,.83]]){
    const low=scan(x-w*.5,x+w*.5,z-d*.5,z+d*.5)
    g.solid('sill',x-w*.5,x+w*.5,z-d*.5,z+d*.5,low.low-.08,low.high+H)
  }
  return {id:'slope-side-cargo-apron',group:'apron',finish:'concrete',base:ground(-15,-42),
    bounds:bounds(g),doors:[],roofPieces:[],walls:g.walls,floors:g.floors,stairs:g.stairs,entry:at(-15,-42)}
}

const berthPlans=[
  {id:'north-outer-berth',extent:[63,73,-71,-31],head:37.6,foot:33.45,z:-50.5,wet:'east',wetAt:-37.05,wetEnd:86.4},
  {id:'south-outer-berth',extent:[19,29,2.5,39.5],head:-2.0,foot:-7.25,z:16.0,wet:'south',wetAt:24.0,wetEnd:52.9},
] as const
function berth(plan:typeof berthPlans[number]):DocksPart{
  const g=builder(),[l,r,n,s]=plan.extent,z=plan.z,y=lower,width=4.6,t=.34
  const {head,foot}=plan,innerN=z-width*.5,innerS=z+width*.5
  const deckPieces:CampHallBox[]=[],rails:CampHallBox[]=[]
  const flat=(l:number,r:number,n:number,s:number)=>{
    const b=g.solid('floor',l,r,n,s,y-t,y)
    if(b)deckPieces.push(b)
  }
  flat(l,r,n,s)
  flat(head,l,innerN,innerS)
  function pile(x:number,z:number,top:number,w=.59){
    const q=w*.5,native=scan(x-q,x+q,z-q,z+q).low
    if(native+.02<top)g.solid('column',x-q,x+q,z-q,z+q,native-.40,top)
  }
  const nz=Math.ceil((s-n)/6.65),nx=Math.ceil((l-head)/6.3)
  for(let i=0;i<=nz;i++){
    const q=n+1.28+(s-n-2.56)*i/nz
    // Off-axis piles leave genuine swimming lanes below the raised floor.
    for(const x of [l+.83,r-1.06])pile(x,q,y-t,.64)
  }
  for(let i=0;i<nx;i++){
    const x=head+1.15+(l-head-2.2)*i/nx
    for(const a of [innerN+.59,innerS-.59])pile(x,a,y-t)
  }
  const groundAt=Math.min(ground(foot,innerN),ground(foot,z),ground(foot,innerS))
  g.run(foot,head,innerN,innerS,Math.min(y-.04,groundAt+.025),y,'x')
  const railsAt=(axis:'x'|'z',at:number,lo:number,hi:number)=>{
    const b=axis==='x'?g.solid('rail',lo,hi,at-.075,at+.075,y,y+.91):
      g.solid('rail',at-.075,at+.075,lo,hi,y,y+.91)
    if(b)rails.push(b)
  }
  const m=.085,gap=4.56,glo=plan.wetAt-gap*.5,ghi=plan.wetAt+gap*.5
  railsAt('x',n+m,l,r)
  if(plan.wet==='south'){railsAt('x',s-m,l,glo);railsAt('x',s-m,ghi,r)}
  else railsAt('x',s-m,l,r)
  if(plan.wet==='east'){railsAt('z',r-m,n+.16,glo);railsAt('z',r-m,ghi,s-.16)}
  else railsAt('z',r-m,n+.16,s-.16)
  railsAt('z',l+m,n+.16,innerN);railsAt('z',l+m,innerS,s-.16)
  railsAt('x',innerN+m,head,l);railsAt('x',innerS-m,head,l)
  let wetJourney:readonly Point[]
  const end=plan.wetEnd
  if(plan.wet==='east'){
    g.run(r,end,glo,ghi,-.84,y,'-x')
    wetJourney=[at(end+1.72,plan.wetAt),at(r-1.18,plan.wetAt)]
    for(const sel of [0.35,.77])for(const z of [glo+.34,ghi-.34]){
      pile(r+(end-r)*sel,z,y+(-.84-y)*sel-.15,.45)
    }
  }else{
    g.run(glo,ghi,s,end,-.84,y,'-z')
    wetJourney=[at(plan.wetAt,end+1.77),at(plan.wetAt,s-1.26)]
    for(const sel of [.31,.74])for(const x of [glo+.34,ghi-.34]){
      pile(x,s+(end-s)*sel,y+(-.84-y)*sel-.14,.45)
    }
  }
  const meta:DocksBerth={id:plan.id,outline:outline(l,r,n,s),bounds:rect(l,r,n,s),deck:y,
    shoreHead:at(head,z),dryFoot:at(foot,z),inside:at((l+r)*.5,z),wetStep:g.stairs.at(-1)!,wetJourney,deckPieces,rails}
  return {id:plan.id,group:'berth',finish:'tidal-timber',base:y,bounds:bounds(g),doors:[],roofPieces:[],
    walls:g.walls,floors:g.floors,stairs:g.stairs,entry:meta.dryFoot,berth:meta}
}

let sites:readonly DocksPart[]|undefined
export function exteriorDocksParts(){
  return sites??=[
    warehouse('north-transverse-shed','grey-corrugate',[-62,-18,-98,-74],
      [['north',-41.3,4.3],['east',-85.85,4.68]],4.93),
    warehouse('middle-long-shed','salt-grey',[-46,-22,-65,-27],
      [['east',-45.6,4.52],['west',-49.35,3.75],['east',-35.3,3.86]],4.41),
    southernHall(),apron(),...berthPlans.map(berth),
  ]
}
export function exteriorDocksLayout(){
  const parts=exteriorDocksParts(),berths=parts.flatMap(p=>p.berth?[p.berth]:[])
  return {centre,bounds:exteriorDocksArea,arrival,focus,paths,pavingPolygons,berths,shoreHeads:berths.map(p=>p.shoreHead)}
}
let docks:HarborWalk|undefined
export function exteriorDocks():HarborWalk{
  if(!docks){
    const parts=exteriorDocksParts(),berths=parts.flatMap(p=>p.berth?[p.berth.bounds]:[])
    const paving=[rect(-18.5,-9.8,-97,-74),rect(-20.8,-12.5,-73,-29),rect(-34,-27,-18,20)]
    docks={centre,bounds:exteriorDocksArea,base:parts[0].base,lower,entry:arrival,parts,berths,paving,
      clearings:[...parts.filter(p=>p.group==='warehouse').map(p=>p.bounds),...paving],
      walls:parts.flatMap(p=>p.walls),floors:parts.flatMap(p=>p.floors),stairs:parts.flatMap(p=>p.stairs)}
  }
  return docks
}
