import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

export type ParadiseTone='slate'|'sandstone'|'earth'
export type ParadiseFinish='pale-stone'|'red-tile'|'timber'|'dark-stone'
type Side=Door['side']
type DoorPlan=readonly [side:Side,mid:number,w:number]
type RoofShape=Readonly<{h:number;a:number;c:number}>
type Cap='hip'|'gable'|'flat'
type PartPlan=Readonly<{
  id:string;extent:readonly [number,number,number,number];finish:ParadiseFinish
  wall:number;cap:Cap;rise?:number;doors:readonly DoorPlan[];gallery?:boolean;open?:boolean
}>
export type ParadisePart=CampHall&Readonly<{
  id:string;bounds:Bounds;base:number;roof:CampHallBox;finish:ParadiseFinish;cap:Cap
  doors:readonly Door[];gallery?:Readonly<{y:number;stairs:readonly CampHallStair[];landings:readonly Point[]}>
}>
export type ParadiseFeature=Readonly<{id:string;box:CampHallBox;shape:'octagon'|'long-planter'|'round-planter'}>
export type ParadiseResort=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;upper:number;parts:readonly ParadisePart[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Paradise Resort')!
const centre={x:marker.east,z:marker.south} as const
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorParadiseArea:Bounds=rect(-95,94,-132,87)
const arrival=at(11.72,-100.2),focus=at(10.10,-53.25)
const axis:Record<Side,readonly [number,number]>={north:[0,-1],south:[0,1],west:[-1,0],east:[1,0]}
const up:Record<Side,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}
const outlines=(points:readonly (readonly [number,number])[])=>points.map(([x,z])=>at(x,z))
const overlay=(tone:ParadiseTone,points:readonly (readonly [number,number])[])=>({tone,outline:outlines(points)})
const paving=[
  // The bent open approach is deliberately longer and narrower than the court.
  overlay('sandstone',[[4,-101],[21,-101],[21,-88],[34.3,-88],[34.3,-77.7],[18.7,-77.7],[18.7,-52.8],[-3.6,-52.8],[-3.6,-78.6],[-12.7,-78.6],[-12.7,-88],[4,-88]]),
  overlay('slate',[[-50.4,-32.9],[-26,-32.9],[-26,-50],[25.9,-50],[25.9,-43],[46.9,-43],[46.9,-31],[72.7,-31],[76.8,-10],[76.8,15],[47.4,15],[47.4,28.9],[34.9,29.4],[34.9,41.4],[-39.9,40.7],[-39.9,24.8],[-50.4,24.8]]),
  overlay('sandstone',[[-48.4,-24],[-79.3,-24],[-79.3,-1.9],[-84.1,-1.9],[-84.1,13.7],[-79.3,13.7],[-79.3,23.4],[-48.4,23.4]]),
  overlay('sandstone',[[-11.8,-23.6],[30.7,-23.6],[30.7,20.15],[-11.8,20.15]]),
  overlay('sandstone',[[-28.1,43],[23.3,43],[23.3,74.4],[-27.4,74.4],[-27.4,69.3],[-30.6,69.3],[-30.6,49.8],[-28.1,49.8]]),
  overlay('earth',[[-75,-121],[-49,-121],[-49,-104],[-59,-104],[-61,-96],[-73,-96],[-78,-109]]),
  overlay('earth',[[-64,-107],[-58,-107],[-39,-105],[-18,-101],[-9,-96],[-11,-93],[-39,-101],[-59,-103],[-64,-102]]),
]
const courtBoundary=outlines([[-12,-23.5],[31,-23.5],[31,22.1],[-12,22.1]])
const courtyard = {
  centre:at(8.6,-2), outline:courtBoundary,
  // These are natural walking bands, not three floating level plates. Paving
  // drapes over the measured terrain while the side galleries sit separately.
  terraces:[rect(-12,0,-23.5,22.1),rect(0,17,-23.5,22.1),rect(17,31,-23.5,22.1)],
}
const paths={
  north:outlines([[15,-136],[13,-113],[11,-102],[11.72,-100.2]]),
  northwest:outlines([[-53,-130],[-32,-127],[-15,-116],[0,-105],[8,-101.6],[11.72,-100.2]]),
  court:outlines([[9.6,-17.8],[-3.7,-15.7],[-3.7,8.2],[11.9,10.2],[19.4,9.4],[19.1,-10.6],[9.6,-17.8]]),
  south:outlines([[-32.17157,117],[-25,104],[-18,92],[-14,78],[-4.5,78],[-4.6,64],[-4.8,48],[-2.4,39],[0,28.75]]),
}
const layout={centre,bounds:exteriorParadiseArea,arrival,focus,paving,courtyard,paths}
export function exteriorParadiseLayout(){return layout}
export function exteriorParadiseFocus(){return focus}

const structures:readonly PartPlan[]=[
  {id:'northwest-lodge',extent:[-72,-47.8,-116,-104.2],finish:'timber',wall:3.26,cap:'hip',rise:2.5,
    doors:[['south',-57.9,3.12],['east',-109.15,2.37]]},
  {id:'reception-canopy',extent:[-12.4,1.3,-76.6,-63.15],finish:'pale-stone',wall:3.3,cap:'gable',rise:1.65,open:true,
    doors:[['north',-4.8,4.32],['south',-6.0,3.65]]},
  {id:'north-processional-hall',extent:[-11.7,26.4,-50.55,-31.35],finish:'red-tile',wall:4.28,cap:'hip',rise:3.38,
    doors:[['north',9.65,5.45],['south',10.32,5.5],['east',-39.8,2.78]]},

  {id:'west-long-gallery',extent:[-42.1,-23.7,-25.3,18.35],finish:'red-tile',wall:3.52,cap:'hip',rise:3.48,gallery:true,
    doors:[['north',-32.65,3.46],['south',-32.0,4.0],['east',-12.3,3.79],['east',8.5,3.22],['west',-2.0,2.98]]},
  {id:'west-garden-canopy',extent:[-72.4,-57.5,-23.55,-10.1],finish:'timber',wall:3.16,cap:'gable',rise:2.01,open:true,
    doors:[['east',-16.2,4.1],['west',-16.64,4.0]]},
  {id:'west-quiet-pavilion',extent:[-69.8,-52.5,13.5,23.9],finish:'dark-stone',wall:3.19,cap:'hip',rise:1.89,
    doors:[['east',18.5,2.82],['north',-63.26,2.62]]},

  {id:'east-deep-pavilion',extent:[47.2,65.6,-43.3,13.1],finish:'red-tile',wall:5.43,cap:'gable',rise:4.11,
    doors:[['west',4.4,3.6],['east',-27.7,3.43],['south',56.49,3.57]]},
  {id:'east-court-return',extent:[32.75,47.2,-13,-.15],finish:'pale-stone',wall:4.04,cap:'gable',rise:2.29,
    doors:[['west',-5.6,3.76],['south',40.45,3.14]]},
  {id:'east-outside-return',extent:[65.6,77.8,-16.3,.7],finish:'dark-stone',wall:4.13,cap:'gable',rise:2.52,
    doors:[['east',-7.3,3.1],['north',71.92,2.67]]},

  {id:'south-west-loggia',extent:[-34.7,-8.25,27.3,39.7],finish:'pale-stone',wall:3.27,cap:'flat',open:true,
    doors:[['north',-22.1,4.17],['south',-20.3,4.02]]},
  {id:'south-east-loggia',extent:[4.8,30.2,26.9,37.3],finish:'timber',wall:3.04,cap:'hip',rise:1.98,open:true,
    doors:[['north',21.9,4.12],['south',24.7,3.92]]},
  {id:'south-west-guesthouse',extent:[-25.7,-8.1,47.1,70.55],finish:'red-tile',wall:3.71,cap:'hip',rise:2.86,
    doors:[['south',-17.65,3.32],['east',57.4,3.0],['north',-17.25,3.38]]},
  {id:'south-east-guesthouse',extent:[4.4,19.3,46.4,71.7],finish:'timber',wall:3.55,cap:'hip',rise:2.45,
    doors:[['south',12.5,3.12],['west',57.67,2.89],['north',12.37,3.14]]},
]

const caps=new WeakMap<object,RoofShape>()
function hip(w:number,d:number,h:number):RoofShape{
  return {h,a:w>=d?(w-d*.84)/2:0,c:w>=d?0:(d-w*.84)/2}
}
function foot(g:ReturnType<typeof builder>,l:number,r:number,n:number,s:number,top:number,low:number,open:boolean){
  if(top-low<=2.08){g.solid('foundation',l,r,n,s,low-.23,top);return}
  const bottom=top-.41
  g.solid('foundation',l,r,n,s,bottom,top)
  if(!open){
    // A sealed terrain-contact foundation prevents walking into a thin,
    // downhill gap and getting wedged where the native bed rises beneath it.
    // Visually follow the hill with small actual stone courses, not one
    // uniform wall all the way down to the lowest point across the plot.
    const inset=.58
    function course(a:number,b:number,c:number,d:number){
      const {low}=groundStats(a,b,c,d)
      g.solid('foundation',a,b,c,d,Math.min(bottom-.03,low-.22),bottom)
    }
    course(l+inset,r-inset,n+inset,s-inset)
    const rows=Math.ceil((s-n)/3.4),cols=Math.ceil((r-l-2*inset)/3.4)
    for(let j=0;j<rows;j++){
      const a=n+(s-n)*j/rows,b=n+(s-n)*(j+1)/rows
      course(l,l+inset,a,b);course(r-inset,r,a,b)
    }
    for(let i=0;i<cols;i++){
      const a=l+inset+(r-l-2*inset)*i/cols,b=l+inset+(r-l-2*inset)*(i+1)/cols
      course(a,b,n,n+inset);course(a,b,s-inset,s)
    }
    return
  }
  const col=Math.max(2,Math.ceil((r-l)/8)),row=Math.max(2,Math.ceil((s-n)/8))
  for(let i=0;i<col;i++)for(let j=0;j<row;j++){
    const x=l+.66+(r-l-1.32)*i/(col-1),z=n+.66+(s-n-1.32)*j/(row-1),radius=.48
    let y=Infinity
    for(const dx of [-radius,radius])for(const dz of [-radius,radius])y=Math.min(y,ground(x+dx,z+dz))
    if(bottom>y-.17)g.solid('column',x-radius,x+radius,z-radius,z+radius,y-.17,bottom)
  }
}
function groundStats(l:number,r:number,n:number,s:number){
  let low=Infinity,high=-Infinity
  const nx=Math.max(2,Math.ceil((r-l)/.94)),nz=Math.max(2,Math.ceil((s-n)/.94))
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const y=ground(l+(r-l)*i/nx,n+(s-n)*j/nz)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  return {low,high}
}

function buildPart(p:PartPlan):ParadisePart{
  const [l,r,n,s]=p.extent,w=r-l,d=s-n,g=builder()
  const {low,high}=groundStats(l,r,n,s),base=high+.12,slab=.24,t=.25
  const common=p.gallery?base+p.wall:undefined
  const eave=(common??base)+(p.gallery?3.29:p.wall)
  foot(g,l,r,n,s,base,low,!!p.open)
  const corners:Record<Side,number>={north:n,south:s,west:l,east:r}
  const isX=(q:Side)=>q==='east'||q==='west'
  for(const [side,mid,width] of p.doors){
    const xAxis=isX(side),[dx,dz]=axis[side],direction=dx||dz,gate=corners[side]
    const span=width+.44,edge=gate+direction*.55
    const pAt=(u:number,v:number)=>xAxis?at(u,v):at(v,u)
    const yAt=(u:number,v:number)=>xAxis?ground(u,v):ground(v,u)
    const rect=(u:number,v:number,a:number,b:number)=>{
      const ia=Math.min(u,v),ib=Math.max(u,v)
      return xAxis?[ia,ib,a,b] as const:[a,b,ia,ib] as const
    }
    const ends=(v:number)=>[yAt(v,mid),yAt(v,mid-span*.5),yAt(v,mid+span*.5)]
    if(base>Math.min(...ends(edge))+.19)
      g.solid('foundation',...rect(gate,edge,mid-span*.5,mid+span*.5),Math.min(...ends(edge))-.14,base)
    let run=1.55
    for(;run<8.31&&base-Math.min(...ends(edge+direction*run))>.40*run;run+=.24){}
    const end=edge+direction*run
    const lo=Math.min(base-.03,Math.min(...ends(end))+.028)
    g.run(...rect(edge,end,mid-span*.5,mid+span*.5),lo,base,up[side])
    // Keep a .55 m threshold even when near-grade, so the ramp's top
    // physically meets the exact under-wall slab at every frame rate.
    if(base<=Math.min(...ends(edge))+.19)
      g.solid('foundation',...rect(gate,edge,mid-span*.5,mid+span*.5),base-.25,base)
    g.doors.push({side,width,entry:pAt(end+direction*.78,mid),inside:pAt(gate-direction*1.15,mid)})
  }

  for(const side of ['north','south','west','east'] as const){
    const xAxis=isX(side),axis=xAxis?'z':'x',width=xAxis?d:w,start=xAxis?n+t:l,stop=xAxis?s-t:r
    const edge=corners[side],sign=side==='north'||side==='west'?1:-1,wall=edge+sign*t*.5
    const doors=p.doors.filter(([f])=>f===side).map(([,o,s])=>[o,s,0,2.88] as const)
    const count=Math.min(5,Math.max(2,Math.floor(width/6.5)))
    const openings:Opening[]=Array.from({length:count},(_,i)=>[
      start+(stop-start)*(i+.68)/(count+.42),width>21?2.58:1.64,
      p.finish==='pale-stone'?1.04:.93,p.gallery?2.50:2.61
    ])
    const outer=common??eave
    if(p.open){
      const columns=Math.min(5,Math.max(3,Math.round(width/5.9)))
      for(let i=0;i<columns;i++){
        const q=start+.70+(stop-start-1.4)*i/(columns-1)
        if(doors.some(([u,w])=>Math.abs(u-q)<w*.5+.50))continue
        if(xAxis)g.solid('column',wall-.23,wall+.23,q-.23,q+.23,base,eave-.57)
        else g.solid('column',q-.23,q+.23,wall-.23,wall+.23,base,eave-.57)
      }
      g.face(axis,wall,start,stop,eave-.57,eave-slab,[],'lintel',t)
    }else{
      const holes=[...doors,...openings.filter(([o,w])=>doors.every(([u,span])=>Math.abs(u-o)>(w+span)*.5+.43))].sort((a,b)=>a[0]-b[0])
      g.face(axis,wall,start,stop,base,outer-slab,holes,'wall',t)
      if(common)g.face(axis,wall,start,stop,common,eave-slab,openings,'wall',t)
    }
  }

  let gallery:ParadisePart['gallery']
  if(common){
    const holes=[
      {l:-38.74,r:-36.24,n:-15.35,s:-4.15,up:'z' as const},
      {l:-29.97,r:-27.47,n:2.35,s:13.65,up:'-z' as const},
    ]
    const blades=[l,...holes.flatMap(h=>[h.l,h.r]),r]
    for(let i=1;i<blades.length;i++){
      const a=blades[i-1],b=blades[i],j=holes.find(q=>q.l===a&&q.r===b)
      if(j){g.solid('floor',a,b,n,j.n,common-slab,common);g.solid('floor',a,b,j.s,s,common-slab,common)}
      else g.solid('floor',a,b,n,s,common-slab,common)
    }
    const stairs:CampHallStair[]=[],landings:Point[]=[]
    for(const hole of holes){
      g.run(hole.l,hole.r,hole.n,hole.s,base,common,hole.up)
      stairs.push(g.stairs.at(-1)!)
      for(const x of [hole.l-.075,hole.r+.075])
        g.solid('rail',x-.071,x+.071,hole.n,hole.s,common,common+.9)
      const z=hole.up==='z'?hole.n-.07:hole.s+.07
      g.solid('rail',hole.l,hole.r,z-.071,z+.071,common,common+.9)
      landings.push(at((hole.l+hole.r)/2,hole.up==='z'?hole.s+1.20:hole.n-1.20))
    }
    gallery={y:common,stairs,landings}
  }
  const roof=g.solid('roof',l,r,n,s,eave-slab,eave)!
  const rise=p.rise??2.25
  const shape=p.cap==='flat'?{h:0,a:0,c:0}:p.cap==='hip'?hip(w,d,rise):
    {h:rise,a:w>d?w*.47:0,c:w>d?0:d*.47}
  caps.set(roof,shape)
  const items=[...g.walls,...g.floors,...g.stairs]
  const minX=Math.min(...items.map(b=>b.x-b.w*.5)),maxX=Math.max(...items.map(b=>b.x+b.w*.5))
  const minZ=Math.min(...items.map(b=>b.z-b.d*.5)),maxZ=Math.max(...items.map(b=>b.z+b.d*.5))
  const bounds={x:(minX+maxX)*.5,z:(minZ+maxZ)*.5,w:maxX-minX,d:maxZ-minZ}
  return {id:p.id,base,cap:p.cap,finish:p.finish,bounds,roof,walls:g.walls,floors:g.floors,stairs:g.stairs,
    entry:g.doors[0]?.entry??at((l+r)/2,(n+s)/2),doors:g.doors,gallery}
}

export type ParadiseBasin=Readonly<{id:string;outline:readonly Point[];interior:readonly Point[]
  bed:number;water:number;crest:number;rims:readonly CampHallBox[]}>
type Court=CampHall&Readonly<{bounds:Bounds;features:readonly ParadiseFeature[];basin:ParadiseBasin}>
let courtState:Court|undefined
export function exteriorParadiseCourt():Court{
  if(!courtState){
    const g=builder(),features:ParadiseFeature[]=[]
    function feature(id:string,shape:ParadiseFeature['shape'],l:number,r:number,n:number,s:number,h:number,on?:number){
      const {low,high}=groundStats(l,r,n,s)
      const box=g.solid('sill',l,r,n,s,on??low-.11,(on??high)+h)
      if(box)features.push({id,shape,box})
      return box?box.y+box.h*.5:undefined
    }
    // Original sealed stone bed. Its optical water is only renderer
    // metadata; the site never enters the explorer's sea/pool logic.
    const [l,r,n,s]=[.8,16.3,-7.83,4.67],th=.32,h=groundStats(l,r,n,s)
    const bed=h.high+.055,water=bed+.11,crest=bed+.58
    g.solid('foundation',l,r,n,s,h.low-.18,bed)
    const brim=(a:number,b:number,c:number,d:number)=>g.solid('sill',a,b,c,d,bed,crest)!
    const rims=[brim(l,r,n,n+th),brim(l,r,s-th,s),brim(l,l+th,n+th,s-th),brim(r-th,r,n+th,s-th)]
    const polygon=(a:number,b:number,c:number,d:number)=>outlines([[a,c],[b,c],[b,d],[a,d]])
    const basin:ParadiseBasin={id:'court-reflecting-bed',bed,water,crest,rims,
      outline:polygon(l,r,n,s),interior:polygon(l+th,r-th,n+th,s-th)}
    const plinthTop=feature('raised-court-plinth','octagon',5.0,11.9,-4.64,1.55,.48,bed)
    feature('plinth-ornament','round-planter',7.07,9.84,-2.91,-.10,1.06,plinthTop)
    for(const [i,x,z] of [[0,-7,-14.8],[1,22.1,-13.05],[2,-6.4,11.8],[3,23.36,13.8]])
      feature('court-bed-'+i,'long-planter',x-2.2,x+2.2,z-.95,z+.95,.51)
    for(const x of [1.08,22.38])feature('arrival-post-'+x,'round-planter',x-.53,x+.53,-92.9,-91.86,.68)
    courtState={bounds:rect(-12.0,31.3,-94.8,22.4),walls:g.walls,floors:g.floors,stairs:g.stairs,entry:arrival,features,basin}
  }
  return courtState
}
let parts:readonly ParadisePart[]|undefined
export function exteriorParadiseParts(){return parts??=structures.map(buildPart)}
let resort:ParadiseResort|undefined
export function exteriorParadise():ParadiseResort{
  if(!resort){
    const parts=exteriorParadiseParts(),court=exteriorParadiseCourt()
    const west=parts.find(s=>s.id==='west-long-gallery')!
    resort={centre,bounds:exteriorParadiseArea,base:west.base,upper:west.gallery!.y,parts,
      walls:[...parts.flatMap(s=>s.walls),...court.walls],floors:[...parts.flatMap(s=>s.floors),...court.floors],
      stairs:parts.flatMap(s=>s.stairs),entry:arrival}
  }
  return resort
}
export function exteriorParadiseArrival(){return {...arrival,yaw:Math.atan2(focus.x-arrival.x,arrival.z-focus.z)}}
export function exteriorParadiseRoofShape(b:Pick<CampHallBox,'w'|'d'>){
  return caps.get(b)??hip(b.w,b.d,Math.min(3.7,Math.min(b.w,b.d)*.295))
}
export function exteriorParadiseRoofHeight(b:CampHallBox,x:number,z:number){
  const p=exteriorParadiseRoofShape(b),w=b.w*.5,d=b.d*.5
  const t=Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-p.a),(d-Math.abs(z-b.z))/(d-p.c)))
  return b.y+b.h*.5+p.h*t
}
