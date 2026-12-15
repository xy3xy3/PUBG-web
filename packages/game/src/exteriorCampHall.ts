import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import {exteriorBootcampCentre} from './exteriorBootcampLayout.js'

export {bootcampAt,bootcampRect,exteriorBootcampArea,exteriorBootcampCentre,exteriorBootcampLayout} from './exteriorBootcampLayout.js'

type Kind='column'|'wall'|'partition'|'rail'|'floor'|'roof'|'foundation'|'lintel'|'sill'
export type CampHallBox=Readonly<{x:number;y:number;z:number;w:number;h:number;d:number;kind:Kind}>
export type CampHallStair=Readonly<{
  x:number;z:number;w:number;d:number;low:number;high:number;up:'x'|'-x'|'z'|'-z'
}>
export type CampHall=Readonly<{
  walls:readonly CampHallBox[];floors:readonly CampHallBox[];stairs:readonly CampHallStair[];entry:Point
}>

type Rect=readonly [left:number,right:number,north:number,south:number]
type Side=Door['side']
type Step=Readonly<{y:number;stair:CampHallStair;landing:Point}>
type RoofOpening=Readonly<{id:string;kind:'opening'|'stair';area:Bounds;cuts:readonly Bounds[];depth:number}>
export type BootcampRoofForm=Readonly<{
  pieces:readonly CampHallBox[];parapets:readonly CampHallBox[]
  openings:readonly RoofOpening[];recessPanels:readonly CampHallBox[]
}>
export type BootcampCorePart=CampHall&Readonly<{
  id:string;role:'red-core'|'low-annex';bounds:Bounds;doors:readonly (Door&{via?:readonly Point[]})[]
  base:number;roof:CampHallBox;roofForm:BootcampRoofForm;upper?:Step;roofAccess?:Step
}>
type Builder=ReturnType<typeof builder>
type Edge=Readonly<{side:Side;axis:'x'|'z';line:number;lo:number;hi:number}>
type Portal=readonly [side:Side,offset:number,width:number]
type RouteStop=Readonly<Point&{floor?:number}>

const {at,rect,ground,builder}=campBuilder(exteriorBootcampCentre)
const spine=[-10.6,4.4,32.4,79.66] as const,north=[4.4,31.2,32.4,45.48] as const
const south=[4.4,29.47,63.92,79.66] as const,annex=[-38.55,-10.6,44.85,67.32] as const
const mid=14.984761343514032,up=18.274761343514033,top=21.254761343514033,annexCap=17.86476134351403
const skin=.24,slab=.22
const cuts:readonly Rect[]=[
  [-26.9,-24.15,52.65,53.47],[-28.02,-22.98,53.47,55],[-28.64,-22.59,55,57.70],
  [-28.04,-23.40,57.70,59.05],[-26.92,-24.12,59.05,59.71],
]
const first=[-8.72,-6.02,34.11,44.02] as const,next=[-6.13,-3.45,53.95,64.55] as const
// The reference establishes the eastward final rise only. The lower
// indoor approach and opening are authored for this shared collision model.
const flight=[10.8,19.6,66.82,69.58] as const
const flightCut=[12.45,19.6,66.82,69.58] as const
const stairZ=68.2
const northSeam=38.83,southSeam=72.25,annexSeam=57.55
const sample=(p:Rect)=>{
  let low=Infinity,high=-Infinity
  const [l,r,n,s]=p
  for(let i=0;i<=44;i++)for(let j=0;j<=44;j++){
    const y=ground(l+(r-l)*i/44,n+(s-n)*j/44);low=Math.min(low,y);high=Math.max(high,y)
  }
  return {low,high}
}
const ends=(p:Rect):readonly Edge[]=>{
  const [l,r,n,s]=p,t=skin*.5
  return [{side:'north',axis:'x',line:n+t,lo:l,hi:r},{side:'south',axis:'x',line:s-t,lo:l,hi:r},
    {side:'west',axis:'z',line:l+t,lo:n+skin,hi:s-skin},{side:'east',axis:'z',line:r-t,lo:n+skin,hi:s-skin}]
}
function groundDoors(b:Builder,p:Rect,portals:readonly Portal[],base:number){
  const [l,r,n,s]=p
  for(const [side,offset,width] of portals)
    b.approach(side,side==='west'?l:side==='east'?r:side==='north'?n:s,offset,width,base)
}
function face(b:Builder,e:Edge,y:number,cap:number,links:readonly Portal[],window:((u:number,half:number)=>boolean)|boolean=true){
  const doors=links.filter(d=>d[0]===e.side),p=e.hi-e.lo
  const windows:Opening[]=window===false?[]:(p>18?[.20,.43,.67,.84]:p>11?[.26,.72]:[.5])
    .map(k=>e.lo+k*p).filter(u=>(window===true||window(u,p>29?1.06:.83))&&doors.every(q=>Math.abs(q[1]-u)>q[2]*.5+1.44))
    .map(u=>[u,p>29?2.12:1.66,1.04,2.34])
  const openings:Opening[]=[...windows,...doors.map(([,offset,width])=>[offset,width,0,2.48] as const)]
  b.face(e.axis,e.line,e.lo,e.hi,y,cap-slab,openings.sort((a,e)=>a[0]-e[0]),'wall',skin)
}
function roof(b:Builder,p:Rect,y:number){return b.solid('roof',...p,y-slab,y)!}
function deck(b:Builder,p:Rect,y:number,hole?:Rect){
  if(!hole){b.solid('floor',...p,y-slab,y);return}
  const [l,r,n,s]=p,[a,e,u,v]=hole
  for(const q of [[l,a,n,s],[e,r,n,s],[a,e,n,u],[a,e,v,s]] as const)
    b.solid('floor',...q,y-slab,y)
}
function edge(b:Builder,to:CampHallBox[],axis:'x'|'z',line:number,a:number,c:number,y:number,h=.72){
  const t=.23,lo=line-t/2,hi=line+t/2
  const span=axis==='x'?[a,c,lo,hi] as const:[lo,hi,a,c] as const
  const q=b.solid('rail',...span,y,y+h)
  if(q)to.push(q)
}
function roofGuard(b:Builder,p:Rect,sides:readonly Portal[]=[]){
  const result:CampHallBox[]=[]
  for(const e of ends(p)){
    let i=e.lo
    for(const [,mid,w] of sides.filter(q=>q[0]===e.side).sort((a,c)=>a[1]-c[1])){
      edge(b,result,e.axis,e.line,i,Math.max(i,mid-w*.5),top)
      i=Math.max(i,mid+w*.5)
    }
    edge(b,result,e.axis,e.line,i,e.hi,top)
  }
  return result
}
function inputBounds(b:Builder):Bounds{
  const all=[...b.walls,...b.floors,...b.stairs],left=Math.min(...all.map(x=>x.x-x.w*.5))-exteriorBootcampCentre.x
  const right=Math.max(...all.map(x=>x.x+x.w*.5))-exteriorBootcampCentre.x
  const n=Math.min(...all.map(x=>x.z-x.d*.5))-exteriorBootcampCentre.z
  const s=Math.max(...all.map(x=>x.z+x.d*.5))-exteriorBootcampCentre.z
  return rect(left,right,n,s)
}
function straight(b:Builder,p:Rect,y:number,high:number){b.run(...p,y,high,'z');return b.stairs.at(-1)!}
function stairRim(b:Builder,p:Rect,y:number){
  const [l,r,n,s]=p
  for(const x of [l-.064,r+.064])
    b.solid('rail',x-.063,x+.063,n+.055,s,y,y+.81)
  b.solid('rail',l,r,n-.13,n,y,y+.82)
}
function roofShape(pieces:readonly CampHallBox[],parapets:readonly CampHallBox[],openings:readonly RoofOpening[]=[]){
  return {pieces,parapets,openings,recessPanels:[]} as const
}

function redSpine():BootcampCorePart{
  const b=builder(),base=b.foundation(...spine)
  const exterior:readonly Portal[]=[['north',-5.85,2.62],['south',-5.49,2.54],['east',58.28,2.71]]
  groundDoors(b,spine,exterior,base)
  for(const e of ends(spine)){
    // No false window in a shared side. Only the exposed court bay can
    // take east windows. The west wing outside its real access stops
    // matching the wall above the low annex roof.
    const towardCourt=(u:number,half:number)=>u-half>45.68&&u+half<63.72
    const beyondAnnex=(u:number,half:number)=>u+half<44.64||u-half>67.53
    const show=e.side==='east'?towardCourt:e.side==='west'?beyondAnnex:true
    face(b,e,base,mid,exterior,show)
    face(b,e,mid,up,[['west',annexSeam,3.3],['east',northSeam,3.45],['east',southSeam,3.62]],show)
    face(b,e,up,top,[['east',northSeam,3.45],['east',southSeam,3.62]],e.side==='east'?towardCourt:true)
  }
  deck(b,spine,mid,first);deck(b,spine,up,next)
  straight(b,first,base,mid);stairRim(b,first,mid)
  const u=straight(b,next,mid,up);stairRim(b,next,up)
  const cap=roof(b,spine,top)
  const parapets=roofGuard(b,spine,[['east',northSeam,14.2],['east',southSeam,17.2]])
  edge(b,parapets,'z',-10.45,37.3,43.1,top+.72,.55)
  edge(b,parapets,'z',4.27,49.51,53.78,top+.72,.57)
  return {id:'west-spine',role:'red-core',entry:b.doors[0].entry,bounds:inputBounds(b),base,doors:b.doors,
    roof:cap,roofForm:roofShape([cap],parapets),walls:b.walls,floors:b.floors,stairs:b.stairs,
    upper:{y:up,stair:u,landing:at(-4.79,65.27)}}
}

function redWing(isNorth:boolean):BootcampCorePart{
  const p:Rect=isNorth?north:south,b=builder(),base=b.foundation(...p),v=isNorth?northSeam:southSeam
  const external:readonly Portal[]=isNorth?[['north',15.36,2.62],['south',20.91,2.68]]
    :[['north',18.92,2.68],['south',14.42,2.63]]
  groundDoors(b,p,external,base)
  for(const e of ends(p)){
    face(b,e,base,mid,external,e.side!=='west')
    face(b,e,mid,up,[['west',v,isNorth?3.45:3.62]],e.side!=='west')
    face(b,e,up,top,[['west',v,isNorth?3.45:3.62]],e.side!=='west')
  }
  // Adjacent upper slabs touch their exact shared junctions. The lower
  // outside grades vary, so only the two upper circulation planes join.
  deck(b,p,mid);deck(b,p,up)
  let pieces:CampHallBox[],openings:RoofOpening[]=[],roofAccess:Step|undefined
  if(isNorth)pieces=[roof(b,p,top)]
  else{
    const [l,r,n,s]=p,[a,c,u,v]=flightCut
    pieces=([[l,a,n,s],[c,r,n,s],[a,c,n,u],[a,c,v,s]] as const).map(q=>roof(b,q,top))
    const opening=rect(...flightCut)
    openings=[{id:'south-roof-stair',kind:'stair',area:opening,cuts:[opening],depth:top-up}]
    b.run(...flight,up,top,'x')
    roofAccess={y:top,stair:b.stairs.at(-1)!,landing:at(20.7,stairZ)}
  }
  const cap=pieces[0],parapets=roofGuard(b,p,[['west',v,34]])
  if(!isNorth){
    const [a,c,u,v]=flightCut
    edge(b,parapets,'x',u-.115,a,c,top)
    edge(b,parapets,'x',v+.115,a,c,top)
    edge(b,parapets,'z',a-.115,u,v,top)
  }
  edge(b,parapets,'x',isNorth?32.54:79.51,isNorth?16.9:10.1,isNorth?23.1:16.6,top+.72,.61)
  return {id:isNorth?'north-arm':'south-arm',role:'red-core',entry:b.doors[0].entry,bounds:inputBounds(b),base,
    roof:cap,roofForm:roofShape(pieces,parapets,openings),roofAccess,doors:b.doors,walls:b.walls,floors:b.floors,stairs:b.stairs}
}

function lowAnnex():BootcampCorePart{
  const b=builder(),[l,r,n,s]=annex
  b.solid('foundation',...annex,sample(annex).low-.16,mid)
  const external:readonly Portal[]=[['west',annexSeam,3.25],['north',-32.24,2.39],['south',-23.39,2.47]]
  groundDoors(b,annex,external,mid)
  for(const e of ends(annex))face(b,e,mid,annexCap,[...external,['east',annexSeam,3.30]],e.side!=='east')
  const pieces:CampHallBox[]=[]
  let z:number=n
  for(const [a,c,u,v] of cuts){
    if(u>z)pieces.push(roof(b,[l,r,z,u],annexCap))
    pieces.push(roof(b,[l,a,u,v],annexCap),roof(b,[c,r,u,v],annexCap));z=v
  }
  pieces.push(roof(b,[l,r,z,s],annexCap))
  const opening:RoofOpening={id:'west-annex-erosion',kind:'opening',area:rect(-28.64,-22.59,52.65,59.71),
    cuts:cuts.map(i=>rect(...i)),depth:annexCap-mid}
  return {id:'west-low-annex',role:'low-annex',base:mid,entry:b.doors[0].entry,bounds:inputBounds(b),doors:b.doors,
    roof:pieces[0],roofForm:roofShape(pieces,[],[opening]),walls:b.walls,floors:b.floors,stairs:b.stairs}
}

let parts:readonly BootcampCorePart[]|undefined
export function exteriorBootcampCoreParts(){
  return parts??=[lowAnnex(),redSpine(),redWing(true),redWing(false)]
}
let hall:CampHall|undefined
export function exteriorCampHall():CampHall{
  const p=exteriorBootcampCoreParts()
  return hall??={entry:p[0].entry,walls:p.flatMap(x=>x.walls),floors:p.flatMap(x=>x.floors),stairs:p.flatMap(x=>x.stairs)}
}
export function exteriorBootcampArrival(){
  const {entry,inside}=exteriorBootcampCoreParts()[0].doors[0]
  return {...entry,yaw:Math.atan2(inside.x-entry.x,entry.z-inside.z)}
}
export function exteriorBootcampVisitorRoute():readonly RouteStop[]{
  const [low,body,,southWing]=exteriorBootcampCoreParts(),door=low.doors[0]
  return [door.entry,{...door.inside,floor:mid},{...at(-14.10,annexSeam),floor:mid},
    {...at(-8.10,annexSeam),floor:mid},{...at(-8.1,52.92),floor:mid},{...at(-4.79,52.92),floor:mid},
    {...body.upper!.landing,floor:up},{...at(-2.25,65.27),floor:up},{...at(-2.25,southSeam),floor:up},
    {...at(9.7,southSeam),floor:up},{...at(9.7,stairZ),floor:up},{...at(10.8,stairZ),floor:up},
    {...southWing.roofAccess!.landing,floor:top}]
}
export function exteriorBootcampLowOpening(){
  const p=exteriorBootcampCoreParts()[0]
  return {...p.roofForm.openings[0],base:p.base,roof:p.roof.y+p.roof.h*.5,drop:at(-25.6,56.2)}
}
