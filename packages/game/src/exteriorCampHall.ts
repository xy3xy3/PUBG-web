import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import {exteriorHeight} from './exteriorElevation.js'
import {bootcampFooting,exteriorBootcampCentre} from './exteriorBootcampLayout.js'

export {bootcampAt,bootcampRect,exteriorBootcampArea,exteriorBootcampCentre,exteriorBootcampLayout} from './exteriorBootcampLayout.js'

type Kind='column'|'wall'|'partition'|'rail'|'floor'|'roof'|'foundation'|'lintel'|'sill'
export type CampHallBox=Readonly<{
  x:number;y:number;z:number;w:number;h:number;d:number;kind:Kind
}>
export type CampHallStair=Readonly<{
  x:number;z:number;w:number;d:number;low:number;high:number;up:'x'|'-x'|'z'|'-z'
}>
export type CampHall=Readonly<{
  walls:readonly CampHallBox[]
  floors:readonly CampHallBox[]
  stairs:readonly CampHallStair[]
  entry:Readonly<{x:number;z:number}>
}>

type RoomPlan=Readonly<{
  id:string;extent:readonly [number,number,number,number];doors:readonly (readonly [Door['side'],number,number])[]
  wall:number;second?:number
}>
export type BootcampCorePart=CampHall&Readonly<{
  id:string;bounds:Bounds;doors:readonly (Door&{via?:readonly Point[]})[];base:number;roof:CampHallBox
  upper?:Readonly<{y:number;stair:CampHallStair;landing:Point}>
  roofAccess?:Readonly<{y:number;stair:CampHallStair;landing:Point}>
  roofForm?:BootcampRoofForm
}>

const {at,rect,ground,builder}=campBuilder(exteriorBootcampCentre)
// Three uneven masses form an open C. They settle on individually measured
// ground and keep a real open court, not a copied or mirrored indoor plan.
const modules:readonly RoomPlan[]=[
  {id:'west-spine',extent:[-38.55,-12.4,35.3,77.85],wall:3.29,second:2.98,
    doors:[['west',57.55,3.25],['east',51.35,3.14],['north',-34.9,2.75],['south',-26.8,2.57]]},
  {id:'north-arm',extent:[-12.4,2.2,31.6,47.4],wall:3.26,
    doors:[['north',-4.92,2.65]]},
  {id:'north-arm-tip',extent:[2.2,28.2,31.6,47.4],wall:3.39,
    doors:[['south',11.6,3.21],['north',6.15,2.65],['east',39.14,2.62]]},
  {id:'south-arm',extent:[-12.4,-1.5,64.6,80.1],wall:3.07,
    doors:[['south',-6.95,2.49]]},
  {id:'south-arm-step',extent:[-1.5,9.2,64.6,80.1],wall:2.94,
    doors:[['north',3.76,2.49]]},
  {id:'south-arm-tip',extent:[9.2,26.9,64.6,80.1],wall:3.48,
    doors:[['north',17.11,3.06],['south',14.7,2.71],['east',72.5,2.46]]},
  {id:'low-west-return',extent:[-45.2,-38.55,65.3,76.1],wall:2.74,
    doors:[['south',-42,2.26]]},
]

type Rect=readonly [left:number,right:number,north:number,south:number]
type Face=Readonly<{axis:'x'|'z';line:number;start:number;end:number;inset:number}>
type BootcampRoofOpening=Readonly<{id:string;area:Bounds;kind:'stair'|'recess';depth:number}>
type BootcampRoofForm=Readonly<{
  pieces:readonly CampHallBox[];parapets:readonly CampHallBox[]
  openings:readonly BootcampRoofOpening[];recessPanels:readonly CampHallBox[]
}>

const westSkylines:readonly Rect[]=[
  [-32.96,-13.25,39.2,47.4],[-36.14,-12.4,47.4,55.94],[-34.1,-14.08,55.94,65.95],
  [-31.82,-12.4,65.95,73.56],[-25.7,-15.05,73.56,76.94],
]
const westReveals:readonly Rect[]=[[-32.0,-29.18,41.7,45.83],[-20.71,-18.14,51.6,56.38]]
const raisedArms:Readonly<Record<string,{extent:Rect;top:number}>>={
  // Leave a narrow separation where a new upper plane meets an old
  // side window. Ground footprints and window frames stay in place.
  'north-arm':{extent:[-11.74,.88,33.38,47.4],top:18.083},
  'north-arm-tip':{extent:[2.86,21.16,32.78,45.84],top:16.02},
  'south-arm':{extent:[-11.74,-2.44,65.58,78.90],top:17.952},
  'south-arm-step':{extent:[-.84,7.6,66.76,78.85],top:15.84},
  'south-arm-tip':{extent:[9.86,21.84,66.19,77.30],top:14.21},
}

// A setback envelope is the ordered union of adjacent spans, not a tray
// with vertical fins placed on top of a still-rectangular roof.
function skylineOutline(ranges:readonly Rect[]){
  const faces:Face[]=[]
  const face=(axis:Face['axis'],line:number,start:number,end:number,inset:number)=>{
    if(end-start>.06)faces.push({axis,line,start,end,inset})
  }
  function endFace(q:Rect,next:Rect|undefined,north:boolean){
    const [l,r,n,s]=q,line=north?n:s,side=north?1:-1
    if(!next){face('x',line,l,r,side);return}
    face('x',line,l,Math.min(r,next[0]),side)
    face('x',line,Math.max(l,next[1]),r,side)
  }
  for(const [i,q] of ranges.entries()){
    const [l,r,n,s]=q
    face('z',l,n,s,1);face('z',r,n,s,-1)
    endFace(q,ranges[i-1],true);endFace(q,ranges[i+1],false)
  }
  return faces
}

function partitionCap(span:Rect,cuts:readonly Rect[],emit:(p:Rect,cut:number)=>void){
  const [l,r,n,s]=span
  const overlap=cuts.flatMap(([a,b,c,d],i)=>{
    a=Math.max(l,a);b=Math.min(r,b);c=Math.max(n,c);d=Math.min(s,d)
    return b>a&&d>c?[{span:[a,b,c,d] as Rect,i}]:[]
  })
  const edges=[...new Set([n,s,...overlap.flatMap(({span:q})=>[q[2],q[3]])])].sort((a,b)=>a-b)
  for(let i=1;i<edges.length;i++){
    const a=edges[i-1],b=edges[i],mid=(a+b)*.5
    const row=overlap.filter(({span:q})=>q[2]<mid&&q[3]>mid).sort((u,v)=>u.span[0]-v.span[0])
    let x=l
    for(const {span:q,i} of row){
      if(x<q[0])emit([x,q[0],a,b],-1)
      emit([q[0],q[1],a,b],i);x=q[1]
    }
    if(x<r)emit([x,r,a,b],-1)
  }
}

function form(g:ReturnType<typeof builder>){
  const pieces:CampHallBox[]=[],parapets:CampHallBox[]=[],recessPanels:CampHallBox[]=[],openings:BootcampRoofOpening[]=[]
  function slab(p:Rect,y:number,thin=.22,panel=false){
    const box=g.solid('roof',...p,y-thin,y)
    if(box){pieces.push(box);if(panel)recessPanels.push(box)}
    return box
  }
  function roofEdges(edges:readonly Face[],top:number,rich:boolean){
    for(const [i,e] of edges.entries()){
      const w=.24,u=e.line+(w*.5+.012)*e.inset
      const {start:a,end:b}=e
      const band=(l:number,r:number,lo:number,hi:number)=>{
        const p=e.axis==='x'?[l,r,u-w*.5,u+w*.5] as const:[u-w*.5,u+w*.5,l,r] as const
        const edge=g.solid('rail',...p,lo,hi)
        if(edge)parapets.push(edge)
      }
      const low=top+[.79,.71,.72,.84,.74][i%5]
      band(a,b,top,low)
      if(rich&&[1,3,7,10,14].includes(i)&&b-a>3.15)
        band(a+.18,a+Math.min(b-a-.18,4.77+(i%2)*1.94),low,top+1.24+(i%3)*.10)
    }
  }
  function shell(edges:readonly Face[],lo:number,hi:number){
    for(const [i,e] of edges.entries()){
      const {axis,line,start,end,inset}=e,d=end-start
      const width=d>8?1.65:1.28
      const windows=d>4.7?[[start+d*(i%2?.54:.43),width,.91,2.18] as const]:[]
      g.face(axis,line+.125*inset,start,end,lo,hi,windows,'wall',.25)
    }
  }
  return {meta:{pieces,parapets,openings,recessPanels},slab,shell,roofEdges}
}

function buildPart(p:RoomPlan):BootcampCorePart{
  const [l,r,n,s]=p.extent,g=builder(),bounds=rect(l,r,n,s)
  let low=Infinity,high=-Infinity
  for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
    const y=ground(l+(r-l)*i/24,n+(s-n)*j/24)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  const base=high+.15,top=base+p.wall,cap=top+(p.second??0),th=.25,slab=.22
  const supports=bootcampFooting(bounds,base,low,(x,z)=>exteriorHeight('sanhok',x,z))
  g.floors.push(...supports.slabs);g.walls.push(...supports.piers)
  const edge:Record<Door['side'],number>={west:l,east:r,north:n,south:s}
  let courtDoor:(Door&{via:readonly Point[]})|undefined
  for(const [side,offset,width] of p.doors){
    if(p.id!=='west-spine'||side!=='east'){g.approach(side,edge[side],offset,width,base);continue}
    // Follow the hillside with a parallel stair and small turn landing,
    // not a short, steep ramp rising straight across the entire court.
    const c=-9.66,a=c-1.74,b=c+1.74,v=offset+1.74,foot=62.94
    const t=r+4.51,deck=rect(r,t,offset-1.74,v)
    const supports=bootcampFooting(deck,base,Math.min(ground(r,offset),ground(t,offset)),(x,z)=>exteriorHeight('sanhok',x,z))
    g.floors.push(...supports.slabs);g.walls.push(...supports.piers)
    g.run(a,b,v,foot,Math.min(base-.03,ground(c-.74,foot),ground(c+.74,foot))+.015,base,'-z')
    g.solid('rail',t-.14,t,offset-1.74,v,base,base+.82)
    g.solid('rail',r,t-.14,offset-1.74,offset-1.59,base,base+.82)
    courtDoor={side,entry:at(c,foot+.62),via:[at(c,offset)],inside:at(r-1.1,offset),width}
  }
  for(const side of ['north','south','west','east'] as const){
    const alongX=side==='north'||side==='south',low=side==='north'||side==='west'
    const start=alongX?l:n+th,stop=alongX?r:s-th,mid=edge[side]+(low?1:-1)*th*.5
    const atDoor=p.doors.filter(([q])=>q===side).map(([,u,w])=>[u,w] as const)
    const count=Math.max(2,Math.floor((stop-start)/7.3))
    const upper=Array.from({length:count},(_,i)=>[start+(stop-start)*(i+.75)/(count+.52),count>3?2.70:2.28,1.0,2.58] as const)
    const ground=upper.filter(([u,w])=>atDoor.every(([v,d])=>Math.abs(u-v)>(w+d)*.5+.42))
    g.face(alongX?'x':'z',mid,start,stop,base,top-slab,[...ground,...atDoor].sort((a,b)=>a[0]-b[0]),'wall',th)
  }
  let upper:BootcampCorePart['upper']
  if(p.second){
    const x0=l+6.15,x1=x0+3.12,t=n+8.21,b=t+10.52
    for(const [a,d,e,f] of [[l,x0,n,s],[x1,r,n,s],[x0,x1,n,t],[x0,x1,b,s]])
      g.solid('floor',a,d,e,f,top-slab,top)
    g.run(x0,x1,t,b,base,top,'z')
    const stair=g.stairs.at(-1)!
    for(const x of [x0-.075,x1+.075])g.solid('rail',x-.073,x+.073,t,b,top,top+.86)
    g.solid('rail',x0,x1,t-.15,t,top,top+.86)
    upper={y:top,stair,landing:at((x0+x1)*.5,b+1.29)}
  }
  if(p.id==='west-spine'){
    g.solid('sill',r-1.73,r-.44,n+10.6,n+14.5,base,base+.59)
    g.solid('sill',r-1.78,r-.43,s-12.7,s-9.1,base,base+.65)
  }
  if(p.id.endsWith('-arm-tip')){
    for(const side of ['north','south'] as const){
      const x=l+(side==='north'?5.1:9.6)
      if(p.doors.some(([q,o,w])=>q===side&&Math.abs(x-o)<w*.5+.56))continue
      if(side==='north')g.solid('partition',x,x+.20,n+th,n+4.75,base,top-slab)
      else g.solid('partition',x,x+.20,s-4.22,s-th,base,top-slab)
    }
  }
  let roof:CampHallBox,roofAccess:BootcampCorePart['roofAccess'],roofForm:BootcampRoofForm|undefined
  if(p.second){
    const a=l+13.6,b=a+2.96,i=n+23.84,j=i+10.58
    const f=form(g),stair=[a,b,i,j] as const
    const edges=skylineOutline(westSkylines)
    f.shell(edges,top,cap-slab)
    for(const row of westSkylines)partitionCap(row,[stair,...westReveals],(q,index)=>{
      if(index===0)return // existing open stair, full size
      if(index>0){
        // Low closed inset, not an open destroyed roof or a cloth overlay.
        const inset=.125+(index-1)*.04
        f.slab(q,cap-inset,slab-inset,true)
      }else f.slab(q,cap,slab)
    })
    f.meta.openings.push({id:'original-stair',area:rect(...stair),kind:'stair',depth:cap-top},
      ...westReveals.map((q,k)=>({id:'closed-vent-'+k,area:rect(...q),kind:'recess' as const,depth:.125+k*.04})))
    g.run(a,b,i,j,top,cap,'z')
    const stairs=g.stairs.at(-1)!
    for(const x of [a-.075,b+.075])g.solid('rail',x-.074,x+.074,i,j,cap,cap+.84)
    g.solid('rail',a,b,i-.152,i,cap,cap+.86)
    f.roofEdges(edges,cap,true)
    // Keep existing upper terrace boundaries real and well clear of the
    // lower gateways, which still enter the original ground-level shell.
    for(const z of [n,s-.16])g.solid('rail',l,r,z,z+.16,top,top+.81)
    for(const x of [l,r-.16])g.solid('rail',x,x+.16,n+.16,s-.16,top,top+.81)
    roof=f.meta.pieces.filter(x=>!f.meta.recessPanels.includes(x)).sort((x,y)=>y.w*y.d-x.w*x.d)[0]
    roofAccess={y:cap,stair:stairs,landing:at((a+b)*.5,j+1.29)}
    roofForm=f.meta
  }else{
    const baseRoof=g.solid('roof',l,r,n,s,cap-slab,cap)!,rise=raisedArms[p.id]
    roof=baseRoof
    if(rise){
      const f=form(g),edges=skylineOutline([rise.extent]),y=rise.top
      f.shell(edges,cap,y-slab)
      roof=f.slab(rise.extent,y)!
      f.roofEdges(edges,y,p.id==='north-arm'||p.id==='south-arm')
      roofForm=f.meta
    }
  }
  return {id:p.id,base,bounds,roof,roofForm,doors:courtDoor?[g.doors[0],courtDoor,...g.doors.slice(1)]:g.doors,upper,roofAccess,entry:g.doors[0].entry,
    walls:g.walls,floors:g.floors,stairs:g.stairs}
}

let parts:readonly BootcampCorePart[]|undefined
export function exteriorBootcampCoreParts(){return parts??=modules.map(buildPart)}
let hall:CampHall|undefined
export function exteriorCampHall():CampHall{
  const buildings=exteriorBootcampCoreParts()
  return hall??={entry:buildings[0].entry,walls:buildings.flatMap(b=>b.walls),
    floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}
export function exteriorBootcampArrival(){
  const {entry,inside}=exteriorBootcampCoreParts()[0].doors[0]
  return {...entry,yaw:Math.atan2(inside.x-entry.x,entry.z-inside.z)}
}
