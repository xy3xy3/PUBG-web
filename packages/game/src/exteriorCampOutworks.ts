import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Readonly<{x:number;z:number;w:number;d:number}>
type Face='north'|'south'|'east'|'west'
type Portal=Readonly<{face:Face;offset:number;width:number;head?:number;sill?:number}>
type Finish='blue'|'rust'|'plaster'
type OutworkPlan=Readonly<{
  id:string;x:number;z:number;w:number;d:number;head:number;finish:Finish
  doors:readonly Portal[];kind:'warehouse'|'workshop'|'control'|'mess'|'office'
}>

export type CampOutworkDoor=Readonly<{entry:Point;inside:Point;width:number}>
export type CampOutwork=CampHall&Readonly<{
  id:string;finish:Finish;bounds:Bounds;doors:readonly CampOutworkDoor[]
}>

// Original metre-scale buildings, grouped around the approach road and
// central hall. Keep the north freight yard, east bays and inner court distinct.
const plans:readonly OutworkPlan[]=[
  {id:'north-freight',x:9,z:-92,w:24,d:12,head:5.2,finish:'rust',kind:'warehouse',doors:[
    {face:'south',offset:-1.2,width:5,head:3.85},{face:'north',offset:2.1,width:4.4,head:3.7}]},
  {id:'north-dispatch',x:9,z:-68,w:25,d:12,head:4.65,finish:'plaster',kind:'warehouse',doors:[
    {face:'south',offset:0,width:4.9,head:3.8},{face:'east',offset:2.1,width:2.1}]},
  {id:'north-west-store',x:-24,z:-69,w:21,d:11,head:4.8,finish:'blue',kind:'warehouse',doors:[
    {face:'south',offset:-1,width:4.7,head:3.5},{face:'west',offset:.7,width:2.25}]},
  {id:'east-motor-pool',x:31.3,z:-18,w:9.5,d:25,head:5.1,finish:'blue',kind:'warehouse',doors:[
    {face:'south',offset:0,width:4.5,head:3.7},{face:'north',offset:0,width:4.5,head:3.85},
    {face:'west',offset:4.8,width:1.9}]},
  {id:'east-stores',x:30,z:13,w:9.2,d:20,head:4.7,finish:'rust',kind:'warehouse',doors:[
    {face:'south',offset:0,width:4.1,head:3.35},{face:'north',offset:.3,width:3.9,head:3.4}]},
  {id:'north-control',x:-34,z:-33,w:13,d:12,head:3.55,finish:'plaster',kind:'control',doors:[
    {face:'south',offset:-2.7,width:2},{face:'east',offset:3.7,width:1.8}]},
  {id:'west-workshop',x:-43,z:1,w:14,d:11,head:3.35,finish:'plaster',kind:'workshop',doors:[
    {face:'east',offset:0,width:2.6},{face:'south',offset:-3.5,width:2.2}]},
  {id:'south-mess',x:-18,z:32,w:15,d:7.8,head:3.25,finish:'plaster',kind:'mess',doors:[
    {face:'east',offset:0,width:2.35},{face:'west',offset:0,width:2.35}]},
  {id:'court-office',x:22.5,z:28,w:6.5,d:6,head:2.9,finish:'plaster',kind:'office',doors:[
    {face:'west',offset:.15,width:1.65}]},
]
const axis:Record<Face,readonly [number,number]>={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}
const treadIn:Record<Face,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}
const ground=(x:number,z:number)=>exteriorHeight('sanhok',x,z)

function site(plan:OutworkPlan,x0:number,z0:number):CampOutwork{
  const {id,w,d,head,finish}=plan,x=x0+plan.x,z=z0+plan.z
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:CampOutworkDoor[]=[]
  const x1=-w/2,x2=w/2,z1=-d/2,z2=d/2,side=.26
  function box(group:CampHallBox[],kind:CampHallBox['kind'],a:number,b:number,c:number,e:number,lo:number,hi:number){
    if(b>a&&e>c&&hi>lo)group.push({kind,x:x+(a+b)/2,z:z+(c+e)/2,y:(lo+hi)/2,w:b-a,d:e-c,h:hi-lo})
  }
  let low=Infinity,high=-Infinity
  const cols=Math.ceil(w/1.5),rows=Math.ceil(d/1.5)
  for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
    const y=ground(x+x1+w*i/cols,z+z1+d*j/rows)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  const floor=high+.16,roof=floor+head
  const slab=(kind:CampHallBox['kind'],a:number,b:number,c:number,e:number,top:number,thick=.24)=>
    box(floors,kind,a,b,c,e,top-thick,top)
  slab('foundation',x1,x2,z1,z2,floor,floor-low+.40)

  // Split each face into actual portals, sills and headers; a drawing and
  // a player share the same openings rather than a decorative door texture.
  function face(f:Face,base:number,h:number,holes:readonly Portal[]){
    const [dx,dz]=axis[f],extent=dx?d:w
    const line=(a:number,b:number,lo:number,hi:number,kind:CampHallBox['kind'])=>{
      if(dx){const i=dx*(w-side)*.5;box(walls,kind,i-side*.5,i+side*.5,a,b,lo,hi)}
      else{const i=dz*(d-side)*.5;box(walls,kind,a,b,i-side*.5,i+side*.5,lo,hi)}
    }
    let p=-extent/2
    for(const hole of [...holes].sort((a,b)=>a.offset-b.offset)){
      const a=hole.offset-hole.width/2,b=hole.offset+hole.width/2,sill=hole.sill??0
      line(p,a,base,base+h,'wall')
      line(a,b,base,base+sill,'sill')
      line(a,b,base+(hole.head??2.42),base+h,'lintel')
      p=b
    }
    line(p,extent/2,base,base+h,'wall')
  }
  for(const f of Object.keys(axis) as Face[]){
    const width=axis[f][0]?d:w,portals=plan.doors.filter(h=>h.face===f)
    // Side windows sit distinctly above a passable threshold and clear
    // the end columns. Keep enough wall between the openings.
    const windows:Portal[]=[]
    for(const offset of width>18?[-width*.3,0,width*.3]:[-width*.26,width*.26]){
      const opening=width>9?1.78:1.25
      if(portals.every(h=>Math.abs(h.offset-offset)>h.width/2+opening/2+.42))
        windows.push({face:f,offset,width:opening,head:plan.kind==='warehouse'?2.85:2.23,
          sill:plan.kind==='warehouse'?1.45:.90})
    }
    face(f,floor,head-.24,[...portals,...windows])
  }

  for(const p of plan.doors){
    const [dx,dz]=axis[p.face],atX=x+dx*w/2+(dz?p.offset:0),atZ=z+dz*d/2+(dx?p.offset:0)
    const waterline=(run:number)=>ground(atX+dx*run,atZ+dz*run)
    // Give a different landing to each door. Measure its own approach,
    // not the centre of the building or the opposite porch.
    let run=1.4
    for(;run<6.9&&floor-waterline(run)>.48*run;run+=.35){}
    const end=Math.min(floor-.03,waterline(run)+.03)
    const width=p.width+.32
    stairs.push({x:atX+dx*run/2,z:atZ+dz*run/2,w:dx?run:width,d:dz?run:width,
      low:end,high:floor,up:treadIn[p.face]})
    doors.push({entry:{x:atX+dx*(run+.65),z:atZ+dz*(run+.65)},
      inside:{x:atX-dx*1.4,z:atZ-dz*1.4},width:p.width})
  }

  if(plan.kind==='control'){
    // Concrete ground floor; a narrower upper room leaves a walkable
    // front roof terrace. The stair hole fits the width of the same ramp.
    const a=-3.9,b=-1.5,c=-3.75,e=3.05
    slab('roof',x1,a,z1,z2,roof);slab('roof',b,x2,z1,z2,roof)
    slab('floor',a,b,z1,c,roof);slab('floor',a,b,e,z2,roof)
    stairs.push({x:x+(a+b)/2,z:z+(c+e)/2,w:b-a,d:e-c,low:floor,high:roof,up:'-z'})
    for(const j of [a,b])box(walls,'rail',j-.08,j+.08,c,e,roof,roof+.86)
    box(walls,'rail',a,b,e,e+.16,roof,roof+.86)

    // Setback roof room: real south doorway to the surrounding terrace.
    const u=.4,v=x2-.62,r=z1+.62,t=.8,top=roof+2.95
    slab('roof',u,v,r,t,top,.21)
    box(walls,'wall',u,u+.22,r,t,roof,top-.21)
    box(walls,'wall',v-.22,v,r,t,roof,top-.21)
    box(walls,'wall',u,v,r,r+.22,roof,top-.21)
    box(walls,'wall',u,u+.66,t-.22,t,roof,top-.21)
    box(walls,'wall',u+2.04,v,t-.22,t,roof,top-.21)
    box(walls,'lintel',u+.66,u+2.04,t-.22,t,roof+2.38,top-.21)
    box(walls,'rail',x1,x2,z2-.16,z2,roof,roof+.74)
    box(walls,'rail',x1,x2,z1,z1+.16,roof,roof+.74)
  }else{
    slab('roof',x1,x2,z1,z2,roof)
    // Roof steps / machinery hoods break up the skyline without another
    // full-storey volume over the entire footprint.
    if(plan.kind==='warehouse'){
      const long=w>d,u=long?x1+1.25:-1.32,v=long?x2-1.25:1.32
      const a=long?-1.1:z1+1.25,b=long?1.1:z2-1.25
      slab('roof',u,v,a,b,roof+(finish==='blue'?.53:.37),(finish==='blue'?.53:.37))
      // Tough concrete loading bays, with offset posts so both aisle and
      // straight-through door routes stay open.
      for(const z of d>w?[-d*.31,d*.26]:[-d*.28]){
        const x=long?w*.33:-w*.29
        box(walls,'column',x-.21,x+.21,z-.21,z+.21,floor,roof-.24)
      }
    }
    if(plan.kind==='workshop')box(walls,'partition',-w*.16,-w*.16+.2,z1+.27,-.8,floor,roof-.24)
    if(plan.kind==='mess')box(walls,'partition',-1.5,1.5,z1+.35,z1+.63,floor,floor+1.12)
    if(plan.kind==='office')box(walls,'rail',1.7,2.72,-1.45,1.25,floor,floor+.82)
  }
  let l=Infinity,r=-Infinity,n=Infinity,s=-Infinity
  for(const b of [...floors,...walls,...stairs]){
    l=Math.min(l,b.x-b.w/2);r=Math.max(r,b.x+b.w/2)
    n=Math.min(n,b.z-b.d/2);s=Math.max(s,b.z+b.d/2)
  }
  const bounds={x:(l+r)/2,z:(n+s)/2,w:r-l,d:s-n}
  return {id,finish,entry:doors[0].entry,walls,floors,stairs,bounds,doors}
}

let district:readonly CampOutwork[]|undefined
export function exteriorCampOutworks():readonly CampOutwork[]{
  if(!district){
    const anchor=exteriorAnchors('sanhok').find(a=>a.name==='Bootcamp')!
    district=plans.map(p=>site(p,anchor.east-30,anchor.south-40))
  }
  return district
}
