import {campBuilder,type Bounds,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'
import {exteriorAnchors} from './exteriorAnchors.js'
import type {PochinkiHouse} from './exteriorPochinki.js'

type Side='north'|'south'|'west'|'east'
type Portal=readonly [Side,number,number?]
type Plan=Readonly<{
  id:string;finish:PochinkiHouse['finish'];l:number;r:number;n:number;s:number;storey:number;
  portals:readonly [Portal,Portal];pitch?:{rise:number;ridge:number};
  loft?:{x:number;lowZ:number;highZ:number;half:number;landing:Point}
}>
export type PochinkiSouthHouse=PochinkiHouse&Readonly<{
  passage:readonly Point[];loftPath?:readonly Point[]
}>
export type PochinkiSouthCourt=CampHall&Readonly<{
  id:'lower-brick-yard'|'blue-upper-yard';bounds:Bounds;houses:readonly PochinkiSouthHouse[];
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[]
}>
export type PochinkiSouth=CampHall&Readonly<{
  centre:Point;bounds:Bounds;groups:readonly PochinkiSouthCourt[];houses:readonly PochinkiSouthHouse[];
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];
  paths:{west:readonly Point[];east:readonly Point[];circuit:readonly Point[]}
}>

const marker=exteriorAnchors('br').find(p=>p.name==='Pochinki')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorPochinkiSouthArea:Bounds=rect(-85,62,38,87)

// Two authored residential groups on native terraces south of the old
// regional road. The historical views guide the spacing, finish and
// silhouettes, not these plans, doors and interior dimensions.
const plans:readonly Plan[]=[
  {id:'south-brick-long',finish:'red-brown',l:-80,r:-65,n:45,s:64,storey:3.04,
    portals:[['north',-72.15,2.36],['south',-72.8]],pitch:{rise:1.47,ridge:4.35}},
  {id:'south-lime-flat',finish:'grey-flat',l:-54,r:-39,n:58,s:72,storey:3.22,
    portals:[['west',64.55],['south',-46.2,2.42]]},
  {id:'south-slate-high',finish:'blue-grey',l:14,r:36,n:50,s:63,storey:3.14,
    portals:[['north',24.7,2.38],['south',25.5,2.42]],pitch:{rise:1.75,ridge:7.35},
    loft:{x:31.55,lowZ:60.85,highZ:53.10,half:1.31,landing:{x:26.7,z:51.90}}},
  {id:'south-ochre-yard',finish:'ochre',l:43,r:58,n:67,s:81,storey:2.97,
    portals:[['north',50.55,2.28],['west',74.6,2.45]],pitch:{rise:1.16,ridge:2.41}},
]
function house(p:Plan):PochinkiSouthHouse{
  const {l,r,n,s}=p,w=r-l,d=s-n,t=.24,slab=.22
  const b=builder(),base=b.foundation(l,r,n,s),upper=p.loft?base+p.storey:undefined
  const cap=(upper??base)+p.storey
  for(const [side,pos,opening=2.24] of p.portals){
    const fence=side==='north'?n:side==='south'?s:side==='west'?l:r
    b.approach(side,fence,pos,opening,base)
  }
  const edges:readonly [Side, 'x'|'z',number,number,number][]=[
    ['north','x',n+t/2,l,r],['south','x',s-t/2,l,r],
    ['west','z',l+t/2,n+t,s-t],['east','z',r-t/2,n+t,s-t],
  ]
  for(const y of upper?[base,upper]:[base]){
    for(const [side,axis,wall,first,last] of edges){
      const groundDoor=y===base?p.portals.find(d=>d[0]===side):undefined
      const openings:[number,number,number?,number?][]=[]
      const span=last-first
      for(const k of (side==='north'||side==='south'?[.27,.72]:[.26,.73])){
        const x=first+k*span,win=span>18?2.45:1.96
        if(!groundDoor||Math.abs(x-groundDoor[1])>(win+(groundDoor[2]??2.24))/2+.40)
          openings.push([x,win,.98,2.19])
      }
      if(groundDoor)openings.push([groundDoor[1],groundDoor[2]??2.24,0,2.52])
      openings.sort((a,b)=>a[0]-b[0])
      b.face(axis,wall,first,last,y,y===base&&upper!==undefined?upper-slab:cap-slab,openings)
    }
  }
  let loftPath:readonly Point[]|undefined
  if(p.loft&&upper!==undefined){
    const {x,highZ,lowZ,half,landing}=p.loft
    const lo=x-half,hi=x+half
    b.solid('floor',l,lo,n,s,upper-slab,upper)
    b.solid('floor',hi,r,n,s,upper-slab,upper)
    b.solid('floor',lo,hi,n,highZ,upper-slab,upper)
    b.solid('floor',lo,hi,lowZ,s,upper-slab,upper)
    b.run(lo,hi,highZ,lowZ,base,upper,'-z')
    const guard=.14
    for(const edge of [lo-guard/2,hi+guard/2])
      b.face('z',edge,highZ+.03,lowZ,upper,upper+.85,[],'rail',guard)
    b.face('x',lowZ+guard/2,lo-guard,hi+guard,upper,upper+.85,[],'rail',guard)
    loftPath=[at(28.4,62.0),at(x,62.0),at(x,51.9),at(landing.x,landing.z)]
  }
  if(p.id==='south-lime-flat'){
    // Deliberately shorter, non-uniform parapets, not a full roof fence.
    b.face('x',n-.28,l-.13,r+.23,cap,cap+.67,[],'rail',.16)
    b.face('z',r+.28,n-.20,n+4.20,cap,cap+.67,[],'rail',.16)
  }
  if(p.id==='south-ochre-yard'){
    // A small north shade eave on two posts, with a real clear doorway.
    const a=50.55,e=n-1.28
    b.solid('roof',a-2.65,a+2.3,n-2.36,n-1.0,base+2.49,base+2.65)
    b.solid('roof',a-2.65,a+2.3,n-1.0,n,base+2.49,base+2.65)
    for(const x of [a-2.40,a+2.08])
      b.solid('column',x-.115,x+.115,e-.115,e+.115,ground(x,e)-.11,base+2.49)
  }
  const roof=b.solid('roof',l-.34,r+.36,n-.31,s+.35,cap-slab,cap)!
  const pitch=p.pitch?{h:p.pitch.rise,a:w>d?p.pitch.ridge:0,c:w<=d?p.pitch.ridge:0}:undefined
  const passage=p.id==='south-lime-flat'?[at(-46.2,64.55)]
    :p.id==='south-ochre-yard'?[at(50.55,74.6)]:[]
  const pieces=[...b.walls,...b.floors,...b.stairs]
  const l0=Math.min(...pieces.map(q=>q.x-q.w/2))-centre.x,r0=Math.max(...pieces.map(q=>q.x+q.w/2))-centre.x
  const n0=Math.min(...pieces.map(q=>q.z-q.d/2))-centre.z,s0=Math.max(...pieces.map(q=>q.z+q.d/2))-centre.z
  return {id:p.id,finish:p.finish,base,upper,roof,pitch,doors:b.doors,entry:b.doors[0].entry,
    bounds:rect(l0,r0,n0,s0),passage,loftPath,walls:b.walls,floors:b.floors,stairs:b.stairs}
}
function makeCourt(id:PochinkiSouthCourt['id'],houses:readonly PochinkiSouthHouse[],west:boolean):PochinkiSouthCourt{
  const b=builder()
  const verge=(l:number,r:number,n:number,s:number,h:number)=>{
    let u=Infinity,v=-Infinity
    for(const x of [l,r])for(const z of [n,s]){const y=ground(x,z);u=Math.min(u,y);v=Math.max(v,y)}
    b.solid('rail',l,r,n,s,u-.15,v+h)
  }
  if(west){
    // One detached dirt rectangle and a narrow brick return, with the
    // north-east entry and south walk around the leaf open.
    verge(-63.4,-60.4,52.70,52.98,.69)
    verge(-56.75,-54.7,52.70,52.98,.74)
    verge(-54.7,-54.42,52.85,56.8,.61)
  }else{
    verge(37.8,41.25,55.40,55.68,.63)
    verge(41.25,41.53,55.55,59.12,.73)
    verge(42.1,42.37,64.2,67.0,.62)
  }
  const courts=west?[rect(-64.35,-54.60,55,66.4),rect(-62.5,-58.2,66.4,70.95)]
    :[rect(28.45,41.8,63.6,71.7),rect(37.7,42.85,65.65,75.1)]
  const paving=west?[...courts,rect(-76.2,-68.2,42.15,45),rect(-51.2,-43.2,72,75.02)]
    :[...courts,rect(21.4,28.25,46.8,50),rect(48.1,53,64.2,67)]
  const bounds=west?rect(-84,-38,40,81):rect(11,61,44,86)
  const entry=west?at(-61.60,48.9):at(34.5,46)
  return {id,entry,bounds,houses,courts,paving,clearings:[...houses.map(h=>h.bounds),...paving],
    walls:[...houses.flatMap(h=>h.walls),...b.walls],floors:houses.flatMap(h=>h.floors),stairs:houses.flatMap(h=>h.stairs)}
}

let town:PochinkiSouth|undefined
/** Physical and visual share the same footprints. This is only used by the Erangel explorer. */
export function exteriorPochinkiSouth():PochinkiSouth{
  if(town)return town
  const houses=plans.map(house),groups=[makeCourt('lower-brick-yard',houses.slice(0,2),true),makeCourt('blue-upper-yard',houses.slice(2),false)]
  const entry=groups[0].entry
  const west=[[-63.176,-6.170],[-62,9],[-63,23],[-62,36],[-61.6,48.9]]
  const east=[[39.0404482785,10.5305938538],[40,24],[39,34],[34.5,46]]
  const circuit=[[-61.60,48.9],[-59.0,51.2],[-58.7,54.7],[-61.15,58.6],[-61.15,68.1],[-57,80.1],[-46,80.15],[-33.5,80.0],[-13,77.3],
    [9.5,73.8],[17.3,71.8],[30.2,68.9],[39,62],[37.08,60.7],[37.08,47.8],[34.5,46]]
  const paths={west:west.map(([x,z])=>at(x,z)),east:east.map(([x,z])=>at(x,z)),circuit:circuit.map(([x,z])=>at(x,z))}
  return town={centre,bounds:exteriorPochinkiSouthArea,groups,houses,entry,paths,
    courts:groups.flatMap(q=>q.courts),paving:groups.flatMap(q=>q.paving),clearings:groups.flatMap(q=>q.clearings),
    walls:groups.flatMap(q=>q.walls),floors:groups.flatMap(q=>q.floors),stairs:groups.flatMap(q=>q.stairs)}
}

export function exteriorPochinkiSouthRoofHeight(b:CampHallBox,x:number,z:number){
  if(b.kind!=='roof')return
  const pitch=exteriorPochinkiSouth().houses.find(h=>h.roof===b)?.pitch
  if(!pitch)return
  const {h,a,c}=pitch,w=b.w/2,d=b.d/2
  return b.y+b.h/2+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
