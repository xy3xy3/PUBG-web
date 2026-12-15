import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import {bootcampFooting} from './exteriorBootcampLayout.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Readonly<{x:number;z:number;w:number;d:number}>
type Face='north'|'south'|'east'|'west'
type Portal=Readonly<{face:Face;offset:number;width:number;head?:number;sill?:number}>
type Finish='blue'|'rust'|'plaster'|'timber'
type District='north-pad'|'east-halls'|'inner'|'perimeter'
type Prefab='short-flat'|'long-flat'|'setback'
type Pitch=Readonly<{h:number;a:number;c:number}>
type OutworkPlan=Readonly<{
  id:string;x:number;z:number;w:number;d:number;head:number;finish:Finish
  doors:readonly Portal[];kind:'warehouse'|'workshop'|'control'|'mess'|'office'|'house';district:District;pitch?:Pitch;prefab?:Prefab
}>

export type CampOutworkDoor=Readonly<{entry:Point;inside:Point;width:number}>
export type CampOutwork=CampHall&Readonly<{
  id:string;finish:Finish;district:District;bounds:Bounds;doors:readonly CampOutworkDoor[]
  roof:CampHallBox;pitch?:Pitch;prefab?:Prefab;roofAccents:readonly (Bounds&{y:number})[]
}>

// The large roofs are divided into a 2+1 pad outside the retained
// north road and a separate two-roof row along the east side. Small houses
// form detached, deliberately unequal neighborhoods outside the yard.
const plans:readonly OutworkPlan[]=[
  {id:'north-freight',district:'north-pad',x:39.5,z:-140.8,w:46.8,d:23.2,head:5.31,finish:'rust',kind:'warehouse',doors:[
    {face:'east',offset:-1.3,width:5.9,head:3.95},{face:'north',offset:18.0,width:4.4,head:3.55}]},
  {id:'north-dispatch',district:'north-pad',x:39.2,z:-111.4,w:47.1,d:21.6,head:4.75,finish:'plaster',kind:'warehouse',doors:[
    {face:'east',offset:-3.1,width:5.30,head:3.79},{face:'north',offset:15.2,width:2.66}]},
  {id:'north-west-store',district:'north-pad',x:-25.4,z:-113.3,w:46.6,d:21.2,head:5.21,finish:'blue',kind:'warehouse',doors:[
    {face:'east',offset:.9,width:5.42,head:3.84},{face:'west',offset:1.3,width:2.76}]},

  {id:'east-motor-pool',district:'east-halls',x:56.9,z:13.3,w:25.1,d:47.1,head:5.32,finish:'blue',kind:'warehouse',doors:[
    {face:'south',offset:-.4,width:5.6,head:3.87},{face:'north',offset:.8,width:4.7,head:3.83},
    {face:'west',offset:5.1,width:2.71}]},
  {id:'east-stores',district:'east-halls',x:57.6,z:86.5,w:24.1,d:46.4,head:4.86,finish:'rust',kind:'warehouse',doors:[
    {face:'south',offset:1.1,width:5.2,head:3.58},{face:'north',offset:-.5,width:5.1,head:3.76},
    {face:'west',offset:-6.12,width:2.58}]},

  {id:'north-control',district:'inner',x:2.1,z:-8.35,w:17.5,d:12.1,head:3.57,finish:'plaster',kind:'control',doors:[
    {face:'south',offset:-2.7,width:2.27},{face:'east',offset:3.7,width:2.14}]},
  {id:'upper-yard-shed',district:'inner',x:-42.5,z:-5.8,w:17.95,d:12.5,head:3.4,finish:'blue',kind:'mess',doors:[
    {face:'south',offset:1.7,width:2.65}]},
  // Public Bootcamp catalog 10605/10606 (small) and 10603/10604 (medium)
  // inform short/long silhouettes only; the two small chart roof marks are not verified full assets.
  // The west two-storey variant uses an original setback, informed by 10603/10604.
  {id:'north-lane-short',district:'inner',x:22,z:14,w:9,d:6,head:2.88,finish:'plaster',kind:'house',prefab:'short-flat',doors:[
    {face:'west',offset:.27,width:2.20},{face:'east',offset:-.31,width:2.05}]},
  {id:'north-lane-board',district:'inner',x:22,z:24,w:9,d:5,head:2.76,finish:'blue',kind:'house',prefab:'long-flat',doors:[
    {face:'west',offset:-.18,width:2.14},{face:'east',offset:.29,width:2.11}]},
  {id:'inner-yard-hut',district:'inner',x:-70.8,z:26.4,w:12.1,d:10.5,head:3.16,finish:'plaster',kind:'office',prefab:'short-flat',doors:[
    {face:'east',offset:.12,width:2.05}]},
  {id:'west-workshop',district:'inner',x:-67.5,z:77.2,w:14.75,d:15.9,head:3.41,finish:'plaster',kind:'workshop',prefab:'setback',doors:[
    {face:'east',offset:.72,width:2.68},{face:'south',offset:-3.5,width:2.22}]},
  {id:'south-mess',district:'inner',x:-42.8,z:118.9,w:20.4,d:11.6,head:3.31,finish:'plaster',kind:'mess',doors:[
    {face:'east',offset:.42,width:2.45},{face:'west',offset:.12,width:2.39}]},
  {id:'court-office',district:'inner',x:-.7,z:126.8,w:13.3,d:12.1,head:3.02,finish:'plaster',kind:'office',doors:[
    {face:'west',offset:.31,width:2.27}]},
  {id:'south-inner-wing',district:'inner',x:-13.1,z:144.3,w:12.95,d:11.65,head:2.91,finish:'rust',kind:'office',doors:[
    {face:'north',offset:1.31,width:2.62}]},

  {id:'east-outside-house',district:'perimeter',x:148,z:-22,w:9.6,d:11.6,head:2.85,finish:'timber',kind:'house',pitch:{h:1.28,a:0,c:3.72},doors:[
    {face:'east',offset:1.4,width:2.19},{face:'south',offset:1.9,width:2.04}]},
  {id:'east-outside-studio',district:'perimeter',x:148,z:1,w:8.4,d:10.1,head:2.71,finish:'plaster',kind:'house',pitch:{h:1.08,a:0,c:2.78},doors:[
    {face:'east',offset:-1.13,width:2.33}]},
  {id:'east-outside-shed',district:'perimeter',x:151,z:16.6,w:7.25,d:8.4,head:2.57,finish:'rust',kind:'house',pitch:{h:.91,a:0,c:2.34},doors:[]},
  {id:'northeast-cottage',district:'perimeter',x:149,z:-108,w:10.6,d:9.4,head:2.91,finish:'timber',kind:'house',pitch:{h:1.21,a:3.53,c:0},doors:[
    {face:'south',offset:.9,width:2.27}]},
  {id:'northeast-storefront',district:'perimeter',x:152,z:-87,w:8.7,d:11.5,head:2.73,finish:'plaster',kind:'house',pitch:{h:.95,a:0,c:3.15},doors:[]},
  {id:'southeast-lane-house',district:'perimeter',x:6,z:187,w:8.4,d:12.2,head:2.97,finish:'plaster',kind:'house',pitch:{h:1.35,a:0,c:4.17},doors:[
    {face:'east',offset:1.3,width:2.31}]},
  {id:'southeast-lane-shed',district:'perimeter',x:15.3,z:168.5,w:6.5,d:7.7,head:2.71,finish:'timber',kind:'house',pitch:{h:1.14,a:0,c:2.54},doors:[]},
  {id:'south-outside-veranda',district:'perimeter',x:-88.8,z:255.9,w:15.7,d:13.3,head:2.82,finish:'timber',kind:'house',pitch:{h:1.47,a:4.48,c:0},doors:[
    {face:'north',offset:1.35,width:2.28},{face:'south',offset:2.25,width:2.24}]},
  {id:'south-outside-small',district:'perimeter',x:-111.7,z:247.5,w:9.74,d:6.95,head:2.76,finish:'plaster',kind:'house',pitch:{h:1.16,a:2.61,c:0},doors:[
    {face:'east',offset:.54,width:2.14}]},
  {id:'south-outside-shed',district:'perimeter',x:-109.9,z:261.9,w:6.7,d:8.1,head:2.52,finish:'rust',kind:'house',pitch:{h:1.01,a:0,c:2.31},doors:[]},
]
const axis:Record<Face,readonly [number,number]>={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}
const treadIn:Record<Face,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}
const ground=(x:number,z:number)=>exteriorHeight('sanhok',x,z)

function site(plan:OutworkPlan,x0:number,z0:number):CampOutwork{
  const {id,w,d,head,finish,district,pitch}=plan,x=x0+plan.x,z=z0+plan.z
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:CampOutworkDoor[]=[]
  const roofAccents:(Bounds&{y:number})[]=[]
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
  const supports=bootcampFooting({x,z,w,d},floor,low,ground)
  floors.push(...supports.slabs);walls.push(...supports.piers)

  // Split each face into actual portals, sills and headers; a drawing and
  // a player share the same openings rather than a decorative door texture.
  function face(f:Face,base:number,h:number,holes:readonly Portal[]){
    const [dx,dz]=axis[f],extent=dx?d:w
    const line=(a:number,b:number,lo:number,hi:number,kind:CampHallBox['kind'])=>{
      if(dx){const i=dx*(w-side)*.5;box(walls,kind,i-side*.5,i+side*.5,a,b,lo,hi)}
      else{const i=dz*(d-side)*.5;box(walls,kind,a,b,i-side*.5,i+side*.5,lo,hi)}
    }
    const inset=dx?side:0
    let p=-extent/2+inset
    for(const hole of [...holes].sort((a,b)=>a.offset-b.offset)){
      const a=hole.offset-hole.width/2,b=hole.offset+hole.width/2,sill=hole.sill??0
      line(p,a,base,base+h,'wall')
      line(a,b,base,base+sill,'sill')
      line(a,b,base+(hole.head??2.42),base+h,'lintel')
      p=b
    }
    line(p,extent/2-inset,base,base+h,'wall')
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
    face(f,floor,head-.24,plan.kind==='house'&&!plan.doors.length?[]:[...portals,...windows])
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

  if(plan.kind==='control'||plan.prefab==='setback'){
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
    box(walls,'wall',u,u+.22,r+.22,t-.22,roof,top-.21)
    box(walls,'wall',v-.22,v,r+.22,t-.22,roof,top-.21)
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
      const long=w>d
      for(const offset of [-.31,-.06,.23]){
        roofAccents.push({x:x+(long?offset*w:.23),z:z+(long?-.25:offset*d),y:roof,w:long?1.65:7.35,d:long?7.41:1.79})
      }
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
  const roofBox=floors.find(b=>b.kind==='roof')!
  return {id,finish,district,pitch,...plan.prefab&&{prefab:plan.prefab},roof:roofBox,roofAccents,entry:doors[0]?.entry??{x,z},walls,floors,stairs,bounds,doors}
}

let district:readonly CampOutwork[]|undefined
export function exteriorCampOutworks():readonly CampOutwork[]{
  if(!district){
    const anchor=exteriorAnchors('sanhok').find(a=>a.name==='Bootcamp')!
    district=plans.map(p=>site(p,anchor.east,anchor.south))
  }
  return district
}

export function exteriorCampOutworkRoofHeight(box:CampHallBox,x:number,z:number){
  const building=exteriorCampOutworks().find(b=>b.roof===box)
  if(!building?.pitch)return
  const {h,a,c}=building.pitch,w=box.w*.5,d=box.d*.5
  return box.y+box.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-box.x))/(w-a),(d-Math.abs(z-box.z))/(d-c)))
}
