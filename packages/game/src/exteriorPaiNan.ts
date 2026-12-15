import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'
import type {CampOutworkDoor} from './exteriorCampOutworks.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Readonly<{x:number;z:number;w:number;d:number}>
type Bank='west'|'east'
type Facade='west'|'east'|'north'|'south'
type Flavor='stilt'|'masonry'|'market'
type Portal=Readonly<{face:Facade;offset:number;width:number;sill?:number;head?:number}>
type Plan=Readonly<{
  id:string;bank:Bank;style:Flavor;finish:PaiNanBuilding['finish'];x:number;z:number;w:number;d:number
  doors:readonly Portal[]
}>
export type PaiNanBuilding=CampHall&Readonly<{
  id:string;bank:Bank;style:Flavor;finish:'timber'|'plaster'|'blue'|'rust';bounds:Bounds
  doors:readonly CampOutworkDoor[]
}>

const origin=exteriorAnchors('sanhok').find(a=>a.name==='Pai Nan')!
/** Broad phase only; no speculative land conversion inside these limits. */
export const exteriorPaiNanArea:Bounds={x:origin.east+43,z:origin.south-1,w:334,d:162}
const at=(x:number,z:number):Point=>({x:origin.east+x,z:origin.south+z})
const ground=(x:number,z:number)=>exteriorHeight('sanhok',x,z)
const normal:Record<Facade,readonly [number,number]>={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]}
const ascent:Record<Facade,CampHallStair['up']>={north:'z',south:'-z',east:'-x',west:'x'}

// Independent riverside lane and individual houses. Keep the lower-bank
// rise, a view out over the river, and a passage around the bridgeheads.
// The relative clusters are reference-informed; these plans are original.
const plans:readonly Plan[]=[
  {id:'west-landing-house',bank:'west',style:'stilt',finish:'timber',x:-43,z:8,w:10.8,d:8.6,
    doors:[{face:'west',offset:0,width:1.86},{face:'east',offset:1.4,width:1.72}]},
  {id:'west-blue-house',bank:'west',style:'masonry',finish:'blue',x:-98,z:-57,w:13.8,d:12.6,
    doors:[{face:'south',offset:-3.59,width:1.95},{face:'east',offset:1.65,width:1.74}]},
  {id:'west-fish-market',bank:'west',style:'market',finish:'rust',x:-61,z:43,w:12,d:7.4,
    doors:[{face:'south',offset:0,width:4.8},{face:'north',offset:0,width:4.8}]},
  {id:'east-river-cottage',bank:'east',style:'stilt',finish:'timber',x:151,z:-52,w:11.3,d:8,
    doors:[{face:'east',offset:0,width:1.9},{face:'west',offset:1.3,width:1.72}]},
  {id:'east-tile-house',bank:'east',style:'masonry',finish:'plaster',x:185,z:-20,w:13.1,d:12.8,
    doors:[{face:'south',offset:-3.40,width:2},{face:'west',offset:1.8,width:1.84}]},
  {id:'east-market',bank:'east',style:'market',finish:'blue',x:194,z:34,w:8.8,d:6.8,
    doors:[{face:'west',offset:0,width:4.75},{face:'east',offset:0,width:4.75}]},
]

function building(p:Plan):PaiNanBuilding{
  const {x,z}=at(p.x,p.z),{w,d,style}=p
  const x1=-w/2,x2=w/2,z1=-d/2,z2=d/2
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:CampOutworkDoor[]=[]
  const side=.21
  function box(g:CampHallBox[],kind:CampHallBox['kind'],l:number,r:number,n:number,s:number,bottom:number,top:number){
    if(r>l&&s>n&&top>bottom)g.push({kind,x:x+(l+r)/2,z:z+(n+s)/2,y:(bottom+top)/2,w:r-l,h:top-bottom,d:s-n})
  }
  const floorBox=(kind:CampHallBox['kind'],l:number,r:number,n:number,s:number,top:number,h=.23)=>
    box(floors,kind,l,r,n,s,top-h,top)
  let minimum=Infinity,maximum=-Infinity
  for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
    const y=ground(x+x1+w*i*.1,z+z1+d*j*.1)
    minimum=Math.min(minimum,y);maximum=Math.max(maximum,y)
  }
  const base=maximum+(style==='stilt'?.76:.16),head=style==='market'?2.86:3.16
  const upper=base+head,roof=upper+(style==='masonry'?2.97:0)
  if(style==='stilt'){
    floorBox('foundation',x1,x2,z1,z2,base,.25)
    for(const i of [x1+.36,0,x2-.36])for(const k of [z1+.30,z2-.30]){
      const lower=ground(x+i,z+k)-.15
      box(walls,'column',i-.16,i+.16,k-.16,k+.16,lower,base-.25)
    }
  }else floorBox('foundation',x1,x2,z1,z2,base,base-minimum+.28)

  function face(dir:Facade,y:number,height:number,openings:readonly Portal[]){
    const [dx,dz]=normal[dir],length=dx?d:w
    const span=(a:number,b:number,low:number,high:number,kind:CampHallBox['kind'])=>{
      if(dx){const q=dx*(w-side)/2;box(walls,kind,q-side/2,q+side/2,a,b,y+low,y+high)}
      else{const q=dz*(d-side)/2;box(walls,kind,a,b,q-side/2,q+side/2,y+low,y+high)}
    }
    let last=-length/2
    for(const o of [...openings].sort((a,b)=>a.offset-b.offset)){
      const l=o.offset-o.width/2,r=o.offset+o.width/2
      span(last,l,0,height,'wall')
      span(l,r,0,o.sill??0,'sill')
      span(l,r,o.head??2.33,height,'lintel')
      last=r
    }
    span(last,length/2,0,height,'wall')
  }

  if(style!=='market'){
    for(const f of Object.keys(normal) as Facade[]){
      const [dx]=normal[f],size=dx?d:w
      const portals=p.doors.filter(o=>o.face===f)
      const candidate:Portal[]=([-size*.25,size*.25]).map(offset=>({face:f,offset,
        width:style==='masonry'?2.25:1.46,sill:.94,head:2.15}))
      face(f,base,head-.23,[...portals,...candidate.filter(o=>portals.every(
        q=>Math.abs(q.offset-o.offset)>(q.width+o.width)/2+.39))])
      if(style==='masonry')face(f,upper,2.97-.23,candidate.map(o=>({...o,sill:1.05,head:2.33})))
    }
  }else{
    // A high open-sided covering, not another generic closed house.
    for(const i of [x1+.34,x2-.34])for(const k of [z1+.30,z2-.30])
      box(walls,'column',i-.13,i+.13,k-.13,k+.13,base,roof-.21)
    if(p.bank==='west')box(walls,'partition',x1+.4,x1+2.02,z1+.34,z2-.34,base,base+.91)
    else box(walls,'partition',x1+.34,x2-.34,z2-1.42,z2-.34,base,base+.86)
  }

  for(const door of p.doors){
    const [dx,dz]=normal[door.face],offset=door.offset
    const a=dx*w*.5+(dz?offset:0),b=dz*d*.5+(dx?offset:0)
    const length=style==='stilt'?1.20:0,width=door.width+.58
    const q=a+dx*length,r=b+dz*length
    if(length){
      if(dx)floorBox('floor',Math.min(a,q),Math.max(a,q),b-width*.5,b+width*.5,base,.22)
      else floorBox('floor',a-width*.5,a+width*.5,Math.min(b,r),Math.max(b,r),base,.22)
    }
    const land=(run:number)=>ground(x+q+dx*run,z+r+dz*run)
    let run=1.35
    for(;run<6.6&&base-land(run)>.43*run;run+=.35){}
    stairs.push({x:x+q+dx*run*.5,z:z+r+dz*run*.5,w:dx?run:width,d:dz?run:width,
      low:Math.min(base-.02,land(run)+.025),high:base,up:ascent[door.face]})
    doors.push({entry:{x:x+q+dx*(run+.62),z:z+r+dz*(run+.62)},
      inside:{x:x+a-dx*1.28,z:z+b-dz*1.28},width:door.width})
  }
  if(style==='masonry'){
    const c=-w*.26,hw=1.02,n=z1+1.85,s=z2-1.90
    floorBox('floor',x1,c-hw,z1,z2,upper);floorBox('floor',c+hw,x2,z1,z2,upper)
    floorBox('floor',c-hw,c+hw,z1,n,upper);floorBox('floor',c-hw,c+hw,s,z2,upper)
    stairs.push({x:x+c,z:z+(n+s)/2,w:hw*2,d:s-n,low:base,high:upper,up:'-z'})
    for(const k of [c-hw,c+hw])box(walls,'rail',k-.08,k+.08,n,s,upper,upper+.84)
    box(walls,'rail',c-hw,c+hw,s,s+.14,upper,upper+.84)
    box(walls,'partition',x2-2.20,x2-.21,z1+2.0,z1+2.18,base,upper-.23)
  }

  // Stepped eaves roughly follow the low roof pitch. They're drawn and
  // collided from these same data rather than hiding an invisible box.
  const span=style==='market'?.34:.47,crest=style==='market'?.24:.64
  floorBox('roof',x1-span,x2+span,z1-span,z2+span,roof,.23)
  if(w>d){
    floorBox('roof',x1-.16,x2+.16,z1*.74,z2*.74,roof+crest*.46,crest*.46+.002)
    floorBox('roof',x1+.14,x2-.14,z1*.32,z2*.32,roof+crest,crest*.54+.002)
  }else{
    floorBox('roof',x1*.74,x2*.74,z1-.16,z2+.16,roof+crest*.46,crest*.46+.002)
    floorBox('roof',x1*.32,x2*.32,z1+.14,z2-.14,roof+crest,crest*.54+.002)
  }
  let left=Infinity,right=-Infinity,north=Infinity,south=-Infinity
  for(const b of [...walls,...floors,...stairs]){
    left=Math.min(left,b.x-b.w/2);right=Math.max(right,b.x+b.w/2)
    north=Math.min(north,b.z-b.d/2);south=Math.max(south,b.z+b.d/2)
  }
  const bounds={x:(left+right)/2,z:(north+south)/2,w:right-left,d:south-north}
  return {id:p.id,bank:p.bank,style,finish:p.finish,entry:doors[0].entry,doors,bounds,walls,floors,stairs}
}

let village:readonly PaiNanBuilding[]|undefined
export function exteriorPaiNan():readonly PaiNanBuilding[]{
  return village??=plans.map(building)
}

/** A dry starting place facing the western timber porch and the river. */
export function exteriorPaiNanArrival(){
  return {...exteriorPaiNan()[0].entry,yaw:Math.PI/2}
}
