import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'
import {exteriorAnchors} from './exteriorAnchors.js'

type Side=Door['side']
type Extent=readonly [left:number,right:number,north:number,south:number]
type Pitch=Readonly<{h:number;a:number;c:number}>
type Plan=Readonly<{
  id:string;finish:'blue-terrace'|'weathered-lime'|'warm-clay'|'slate-plaster'
  extent:Extent;portal:readonly (readonly [Side,number,number])[];room:number;pitch?:Pitch
  upper?:Readonly<{l:number;r:number;n:number;s:number}>
}>
type Storey=Readonly<{y:number;stair:CampHallStair;start:Point;landing:Point}>
export type RozhokTerraceHouse=CampHall&Readonly<{
  id:string;finish:Plan['finish'];footprint:Bounds;bounds:Bounds;base:number;doors:readonly Door[]
  passage:readonly Point[];roof:CampHallBox;pitch?:Pitch;upper?:Storey
}>
export type RozhokTerracePart=CampHall&Readonly<{
  id:'high-row'|'low-strip';bounds:Bounds;houses:readonly RozhokTerraceHouse[]
  verges:readonly CampHallBox[];paving:readonly Bounds[];clearings:readonly Bounds[];focus:Point;tour:readonly Point[]
}>
export type RozhokTerraces=Readonly<{
  centre:Point;houses:readonly RozhokTerraceHouse[];groups:readonly RozhokTerracePart[]
  paths:Readonly<{high:readonly Point[];low:readonly Point[];oldVenue:readonly Point[]}>
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Rozhok')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorRozhokTerraceAreas=[rect(130,160.1,-76,-47),rect(77.7,116,74.8,103.5)] as const

// Separate original silhouettes from the existing village. Their site
// grading is entirely native; video references informed only form and
// material contrast, not surveyed rooms, windows or door positions.
const plans:readonly Plan[]=[
  {id:'ridge-blue-veranda',finish:'blue-terrace',extent:[131.4,144.65,-67,-53.1],room:3.12,
    portal:[['south',138.64,2.58],['north',137.17,2.35]]},
  {id:'ridge-lime-house',finish:'weathered-lime',extent:[147.4,159.2,-71.92,-60.10],room:3.13,
    portal:[['south',152.43,2.48],['west',-69.18,2.36]],pitch:{h:.83,a:3.38,c:0},
    upper:{l:154.36,r:156.92,n:-70.21,s:-62.19}},
  {id:'roadside-warm-yard',finish:'warm-clay',extent:[79.5,93.6,80.5,93.1],room:2.94,
    portal:[['north',86.37,2.46],['south',87.64,2.37]],pitch:{h:1.21,a:4.27,c:0}},
  {id:'roadside-slate-cottage',finish:'slate-plaster',extent:[98.5,110.8,90.2,101.9],room:2.77,
    portal:[['north',103.3,2.36],['east',97.42,2.22]],pitch:{h:1.04,a:0,c:3.15}},
]

function footprint(parts:readonly Bounds[]){
  const axis=(d:'x'|'z',w:'w'|'d')=>[
    Math.min(...parts.map(q=>q[d]-q[w]*.5)),
    Math.max(...parts.map(q=>q[d]+q[w]*.5)),
  ] as const
  const [l,r]=axis('x','w'),[n,s]=axis('z','d')
  return {x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}
}

function house(p:Plan):RozhokTerraceHouse{
  const {id,finish,room,pitch}=p,[l,r,n,s]=p.extent,b=builder(),t=.24,slab=.22
  const base=b.foundation(l,r,n,s),second=p.upper?base+room:undefined
  const cap=(second??base)+(p.upper?2.94:room)
  for(const [side,offset,width] of p.portal)
    b.approach(side,side==='north'?n:side==='south'?s:side==='west'?l:r,offset,width,base)
  const faces:readonly [Side,'x'|'z',number,number,number][]=[
    ['north','x',n+t*.5,l,r],['south','x',s-t*.5,l,r],
    ['west','z',l+t*.5,n+t,s-t],['east','z',r-t*.5,n+t,s-t],
  ]
  for(const y of second===undefined?[base]:[base,second]){
    for(const [side,axis,f,first,last] of faces){
      const door=y===base?p.portal.find(d=>d[0]===side):undefined
      const span=last-first,marks=side==='east'?[.32,.69]:[.22,.76],w=second&&y===second?1.62:1.88
      const holes:Opening[]=marks.map(k=>first+span*k)
        .filter(m=>!door||Math.abs(m-door[1])>(w+door[2])*.5+.42)
        .map(m=>[m,w,finish==='blue-terrace'?1.17:.98,2.21])
      if(door)holes.push([door[1],door[2],0,2.46])
      b.face(axis,f,first,last,y,(y===base?second??cap:cap)-slab,holes.sort((a,b)=>a[0]-b[0]),'wall',t)
    }
  }
  let upper:Storey|undefined
  if(p.upper&&second!==undefined){
    const q=p.upper
    for(const [a,e,u,v] of [[l,q.l,n,s],[q.r,r,n,s],[q.l,q.r,n,q.n],[q.l,q.r,q.s,s]])
      b.solid('floor',a,e,u,v,second-slab,second)
    b.run(q.l,q.r,q.n,q.s,base,second,'-z')
    const mid=(q.l+q.r)*.5,stair=b.stairs.at(-1)!
    for(const u of [q.l-.065,q.r+.065])b.face('z',u,q.n+.025,q.s,second,second+.81,[],'rail',.13)
    b.face('x',q.s+.07,q.l-.10,q.r+.10,second,second+.81,[],'rail',.14)
    upper={y:second,stair,start:at(mid,q.s+.72),landing:at(mid,q.n-.74)}
  }
  const roof=b.solid('roof',l-.34,r+.32,n-.32,s+.33,cap-slab,cap)!
  if(finish==='blue-terrace'){
    // True short interrupted upper edge and a gray flat roof below the
    // taller lime house, not an identical tiled roof on every pad.
    b.face('x',s-.09,l+.5,l+5.96,cap,cap+.67,[],'rail',.18)
    b.face('x',s-.09,l+7.61,r-.54,cap,cap+.67,[],'rail',.18)
    b.face('z',l+.1,s-3.49,s-.1,cap,cap+.69,[],'rail',.18)
  }
  if(finish==='warm-clay'){
    // One small shade on real slender posts, outside the door's opening.
    const x=86.37,v=n-1.5,soffit=base+2.39
    b.solid('roof',x-2.57,x+2.48,n-2.15,n,soffit,soffit+.17)
    for(const u of [x-2.32,x+2.22])
      b.solid('column',u-.11,u+.11,v-.105,v+.105,ground(u,v)-.12,soffit)
  }
  const passage=id==='ridge-lime-house'?[at(151.14,-66.52),at(149.4,-69.18)]
    :id==='roadside-slate-cottage'?[at(104.7,97.42)]:[]
  const bounds=footprint([...b.floors,...b.walls,...b.stairs])
  return {id,finish,footprint:rect(...p.extent),bounds,base,roof,pitch,doors:b.doors,upper,passage,
    walls:b.walls,floors:b.floors,stairs:b.stairs,entry:b.doors[0].entry}
}

function court(id:RozhokTerracePart['id'],houses:readonly RozhokTerraceHouse[]):RozhokTerracePart{
  const high=id==='high-row',b=builder()
  function edge(l:number,r:number,n:number,s:number,rise:number){
    // Isolated low verges sit on their own short native footings; no
    // terrain platforms and no edge through the old connecting paths.
    const h=[ground(l,n),ground(r,n),ground(l,s),ground(r,s)]
    b.solid('rail',l,r,n,s,Math.min(...h)-.10,Math.max(...h)+rise)
  }
  if(high){
    edge(132.55,135.91,-48.61,-48.35,.46)
    edge(132.56,132.82,-50.42,-48.61,.50)
    edge(155.87,158.51,-54.19,-53.96,.48)
  }else{
    edge(80.17,83.50,77.89,78.15,.42)
    edge(81.26,81.52,78.15,79.52,.44)
    edge(93.30,96.06,94.87,95.14,.47)
  }
  const paving=high?[rect(133.02,142.05,-52.82,-47.3),rect(151.0,157.30,-59.77,-54.41)]
    :[rect(83.45,89.12,76,80.4),rect(100.37,107.14,86.3,90.40)]
  const clearings=[...houses.map(x=>x.bounds),...paving]
  const bounds=footprint([...clearings,...b.walls])
  const entry=high?at(146,-37):at(95,72.6),[a,c]=houses
  const [first,exit]=a.doors,[front,side]=c.doors
  // This route is optional ordinary walking: go through each real house,
  // leaving room to pass the independent low yard edge.
  const tour=high?[
    entry,at(145.8,-43),at(141.47,-45.8),first.entry,first.inside,exit.inside,exit.entry,at(140.5,-70.42),
    side.entry,side.inside,...c.passage.slice().reverse(),front.inside,front.entry,
    at(149.7,-49.1),at(146.2,-43),entry,
  ]:[
    entry,at(91.5,75.13),first.entry,first.inside,exit.inside,exit.entry,at(89.5,97),at(92,98.6),
    at(97.06,98.6),at(97.06,86.88),front.entry,front.inside,...c.passage,side.inside,side.entry,
    at(114.62,91.2),at(110.1,84),at(102,80),entry,
  ]
  return {id,bounds,houses,paving,clearings,verges:b.walls,tour,entry,focus:high?at(145,-59.6):at(95.6,86.9),
    walls:[...houses.flatMap(p=>p.walls),...b.walls],
    floors:houses.flatMap(p=>p.floors),stairs:houses.flatMap(p=>p.stairs)}
}

const points=(x:readonly (readonly [number,number])[])=>x.map(([u,v])=>at(u,v))
let layout:RozhokTerraces|undefined
/** Two narrow scenic pads for Erangel exploration, separate from its old village. */
export function exteriorRozhokTerraces():RozhokTerraces{
  if(layout)return layout
  const houses=plans.map(house)
  const high=[[111.6421568627448,-44],[124,-43],[134,-40],[146,-37]] as const
  const low=[[62,61.483],[69,67],[79,70],[85,71],[95,72.6]] as const
  const oldVenue=[...high.slice().reverse(),[97,-42],[77,-39],[61,-34],[49,-23],
    [38,22],[46,32],[56,51],...low] as const
  return layout={centre,houses,groups:[court('high-row',houses.slice(0,2)),court('low-strip',houses.slice(2))],
    paths:{high:points(high),low:points(low),oldVenue:points(oldVenue)}}
}
export function exteriorRozhokTerraceParts(){return exteriorRozhokTerraces().groups}
export function exteriorRozhokTerraceRoofHeight(box:CampHallBox,x:number,z:number){
  if(box.kind!=='roof')return
  const roof=exteriorRozhokTerraces().houses.find(b=>b.roof===box)
  if(!roof?.pitch)return
  const {h,a,c}=roof.pitch,w=box.w*.5,d=box.d*.5
  return box.y+box.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-box.x))/(w-a),(d-Math.abs(z-box.z))/(d-c)))
}
