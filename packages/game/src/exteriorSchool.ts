import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Opening,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type District='campus'|'annex'|'apartments'
type Tone='asphalt'|'concrete'|'earth'
type Finish='pale-stone'|'dark-brick'|'warm-brick'|'weathered-gray'|'soft-stucco'
type Side=Door['side']
type DoorPlan=readonly [side:Side,mid:number,w:number]
type Extent=readonly [number,number,number,number]
type Flight=Readonly<{l:number;r:number;n:number;s:number;up:'z'|'-z'}>
type Plan=Readonly<{
  id:string;group:District;extent:Extent;finish:Finish;wall:number
  doors:readonly DoorPlan[];upper?:number;steps?:readonly Flight[];recess?:boolean
}>
export type SchoolBasin=Readonly<{
  outline:readonly Point[];interior:readonly Point[]
  bed:number;deck:number;edge:readonly CampHallBox[];rails:readonly CampHallBox[]
  steps:readonly CampHallStair[];landings:readonly Point[];entries:readonly Point[]
}>
export type SchoolPart=CampHall&Readonly<{
  id:string;group:District;bounds:Bounds;base:number;roof:CampHallBox;roofPieces:readonly CampHallBox[]
  finish:Finish;doors:readonly Door[]
  gallery?:Readonly<{y:number;stairs:readonly CampHallStair[];landings:readonly Point[]}>
  entryCanopy?:CampHallBox
  rooftop?:Readonly<{
    blocks:readonly Readonly<{body:CampHallBox;cap:CampHallBox}>[]
    rails:readonly CampHallBox[]
  }>
  basin?:SchoolBasin
  spectatorTreads?:readonly CampHallBox[]
  poolGallery?:Readonly<{deck:CampHallBox;stair:CampHallStair;rails:readonly CampHallBox[];foot:Point;landing:Point}>
}>
export type SchoolCampus=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;upper:number;parts:readonly SchoolPart[]
  annex:SchoolPart;paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
  /** Compatibility for the old client during the independently migrated renderer. */
  gym:Bounds&Readonly<{level:number;head:number}>;skylight:Bounds
}>

const marker=exteriorAnchors('br').find(a=>a.name==='School')!
const centre={x:marker.east,z:marker.south} as const
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorSchoolArea=rect(-141,186,-111,94)
const districts={
  campus:rect(-132,-19,-109,9),annex:rect(-137,-92,-46,11),apartments:rect(46,181,-1,91),
}
const north=at(-57.8,-100.05),east=at(140.9,23.9)
const front=at(-58.65,-73.8),view=at(-61.2,-47.35),eastView=at(124.2,45.5)
const points=(p:readonly (readonly [number,number])[])=>p.map(([x,z])=>at(x,z))
const drape=(group:District,tone:Tone,p:readonly (readonly [number,number])[])=>({group,tone,outline:points(p)})
const pavingPolygons=[
  drape('campus','asphalt',[[-122,-108],[-22,-107],[-22,-77],[-35,-77],[-35,-72],[-103,-72],[-103,-77],[-123,-77]]),
  drape('campus','concrete',[[-79.2,-105],[-39.4,-105],[-40.4,-82.2],[-36.7,-76],[-75.7,-76],[-76.7,-85.1]]),
  drape('campus','asphalt',[[-122.5,-65.8],[-110,-79],[-104,-78],[-103,-54],[-108,-35.1],[-107,-3],[-128,-3],[-128,-42]]),
  drape('campus','concrete',[[-95,-35.8],[-33.8,-32.7],[-23,-26.3],[-23,-8.7],[-43.6,-7.1],[-46.2,-12.5],[-95,-12.5]]),
  drape('annex','asphalt',[[-127.9,-39.2],[-94.6,-39.2],[-94.6,4.6],[-99.2,8],[-129.3,8],[-130,-16.9]]),
  drape('apartments','earth',[[134.2,13],[143,11.8],[143,37.7],[151,43.8],[147,53],[129.4,43.7],[122.2,43.8],[122,39],[135.6,35.7]]),
  drape('apartments','earth',[[64.9,35],[90.4,35],[100,42.7],[116.8,42],[118,47.1],[101.6,51.7],[84.6,46.1],[81,58.3],[70.9,58.3],[72,49.4],[66,45.8]]),
  drape('apartments','concrete',[[140.5,53.5],[164,54.7],[165,60.8],[147.4,62],[139.7,59.6]]),
]
const paths={
  north:points([[-10.547,-151],[-35,-138],[-50,-125],[-58,-112],[-57.8,-100.05]]),
  west:points([[-43.417,-178],[-64,-155],[-79,-135],[-80,-118],[-73,-109],[-65.2,-100.6],[-57.8,-100.05]]),
  eastNorth:points([[137.065,-31.5],[141,-23],[140,-6],[140,10],[140.9,23.9]]),
  eastSouth:points([[187.69,9],[169,15],[166.8,28],[146,28],[145.3,39.4],[142,54],[139.7,44.8],[140.9,23.9]]),
  campusLoop:points([[-57.8,-100.05],[-89.1,-95.6],[-111.2,-79.7],[-111.2,-52.6],[-114,-44],[-130,-44],[-133,5.5],[-124,9.5],[-105,9.5],[-97.8,4],[-80.1,-16.5],[-54.1,-17.2],[-21.7,-23],
    [-19.7,-68.3],[-34,-88.3],[-57.8,-100.05]]),
}
const layout={centre,bounds:exteriorSchoolArea,districts,pavingPolygons,paths,arrival:north,eastArrival:east,focus:view,eastFocus:eastView}
export function exteriorSchoolLayout(){return layout}
export function exteriorSchoolFocus(){return view}
export function exteriorSchoolArrival(){return {...north,yaw:Math.atan2(front.x-north.x,north.z-front.z)}}
export function exteriorSchoolEastArrival(){return {...east,yaw:Math.atan2(eastView.x-east.x,east.z-eastView.z)}}

const plans:readonly Plan[]=[
  {id:'teaching-block',group:'campus',extent:[-93.2,-37.7,-73.8,-37.5],finish:'pale-stone',wall:3.52,upper:3.44,recess:true,
    doors:[['north',-58.65,5.42],['south',-59.1,4.72]],
    steps:[{l:-85.2,r:-82.18,n:-64.6,s:-54.1,up:'z'},{l:-48.3,r:-45.33,n:-55.7,s:-45.1,up:'-z'}]},
  {id:'west-teaching-wing',group:'campus',extent:[-105.2,-93.2,-66.8,-38.1],finish:'warm-brick',wall:4.92,
    doors:[['north',-99.1,3.36],['west',-48.4,3.14],['south',-98.5,3.22]]},
  {id:'east-teaching-return',group:'campus',extent:[-37.7,-26.25,-61.3,-29.85],finish:'weathered-gray',wall:5.07,
    doors:[['east',-46.9,3.38],['south',-31.75,3.04]]},

  {id:'apartment-courtyard-west',group:'apartments',extent:[68.5,87.7,4.1,35.3],finish:'warm-brick',wall:3.12,upper:3.05,
    doors:[['east',18.2,2.75],['south',78.7,2.7]],
    steps:[{l:71.7,r:74.20,n:13.1,s:21.82,up:'z'}]},
  {id:'apartment-central',group:'apartments',extent:[112.1,130.3,7.8,31],finish:'soft-stucco',wall:5.42,
    doors:[['west',17.4,2.47],['south',120.63,2.85]]},
  {id:'apartment-roadside',group:'apartments',extent:[145,163,4,24],finish:'weathered-gray',wall:3.28,upper:2.9,
    doors:[['west',13.66,2.63],['south',154.2,2.78]],
    steps:[{l:156.9,r:159.24,n:8.4,s:16.9,up:'-z'}]},
  {id:'apartment-eastern-court',group:'apartments',extent:[152.2,169.8,31.4,52.5],finish:'dark-brick',wall:5.23,
    doors:[['west',40.6,2.88],['south',159.7,2.71]]},
  {id:'apartment-southwest-row',group:'apartments',extent:[56.5,88.3,60.3,80],finish:'soft-stucco',wall:4.48,
    doors:[['north',68.21,2.59],['east',70.77,2.73]]},
  {id:'apartment-southeast-row',group:'apartments',extent:[114.6,145.2,59.3,81.6],finish:'warm-brick',wall:4.67,
    doors:[['north',128.65,2.92],['west',70.1,2.69],['south',132.1,2.43]]},
]
const sides=['north','south','west','east'] as const
const dir:Record<Side,number>={north:-1,south:1,west:-1,east:1}
const up:Record<Side,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}
const xAxis=(q:Side)=>q==='east'||q==='west'
type Builder=ReturnType<typeof builder>
const outline=(l:number,r:number,n:number,s:number)=>points([[l,n],[r,n],[r,s],[l,s]])
function scan(l:number,r:number,n:number,s:number){
  let low=Infinity,high=-Infinity
  const nx=Math.max(2,Math.ceil((r-l)/.77)),nz=Math.max(2,Math.ceil((s-n)/.77))
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const y=ground(l+(r-l)*i/nx,n+(s-n)*j/nz)
    low=Math.min(low,y);high=Math.max(high,y)
  }
  return {low,high}
}
function foundation(g:Builder,l:number,r:number,n:number,s:number,top:number,low:number){
  if(top-low<2.14){g.solid('foundation',l,r,n,s,low-.23,top);return}
  const bottom=top-.41,inset=.56
  g.solid('foundation',l,r,n,s,bottom,top)
  function course(a:number,b:number,c:number,d:number){
    g.solid('foundation',a,b,c,d,Math.min(bottom-.03,scan(a,b,c,d).low-.23),bottom)
  }
  // Solid to native ground, with short exposed plinth courses sitting on
  // the slope rather than drawing one high wall or a trap under a slab.
  course(l+inset,r-inset,n+inset,s-inset)
  const rows=Math.ceil((s-n)/4.15),cols=Math.ceil((r-l-2*inset)/4.15)
  for(let j=0;j<rows;j++){
    const u=n+(s-n)*j/rows,v=n+(s-n)*(j+1)/rows
    course(l,l+inset,u,v);course(r-inset,r,u,v)
  }
  for(let i=0;i<cols;i++){
    const u=l+inset+(r-l-2*inset)*i/cols,v=l+inset+(r-l-2*inset)*(i+1)/cols
    course(u,v,n,n+inset);course(u,v,s-inset,s)
  }
}
function approach(g:Builder,side:Side,edge:number,mid:number,width:number,top:number){
  const x=xAxis(side),sign=dir[side],a=mid-width*.5-.24,b=mid+width*.5+.24,lip=edge+sign*.66
  const y=(t:number,v:number)=>x?ground(t,v):ground(v,t)
  const take=(u:number)=>Math.min(y(u,a),y(u,mid),y(u,b))
  const area=(fa:number,fb:number)=>x?[Math.min(fa,fb),Math.max(fa,fb),a,b] as const:[a,b,Math.min(fa,fb),Math.max(fa,fb)] as const
  const pos=(u:number)=>x?at(u,mid):at(mid,u)
  g.solid('foundation',...area(edge,lip),Math.min(top-.16,take(lip)-.15),top)
  let run=1.6
  for(;run<11.35&&top-take(lip+sign*run)>.36*run;run+=.24){}
  const end=lip+sign*run
  g.run(...area(lip,end),Math.min(top-.04,take(end)+.024),top,up[side])
  g.doors.push({side,width,entry:pos(end+sign*.85),inside:pos(edge-sign*1.12)})
}
function bounds(g:Builder){
  const a=[...g.walls,...g.floors,...g.stairs]
  return {x:(Math.min(...a.map(b=>b.x-b.w/2))+Math.max(...a.map(b=>b.x+b.w/2)))/2,
    z:(Math.min(...a.map(b=>b.z-b.d/2))+Math.max(...a.map(b=>b.z+b.d/2)))/2,
    w:Math.max(...a.map(b=>b.x+b.w/2))-Math.min(...a.map(b=>b.x-b.w/2)),
    d:Math.max(...a.map(b=>b.z+b.d/2))-Math.min(...a.map(b=>b.z-b.d/2))}
}
const rectEdges=([l,r,n,s]:Extent):Record<Side,number>=>({west:l,east:r,north:n,south:s})
function face(g:Builder,ext:Extent,side:Side,y:number,top:number,ports:readonly DoorPlan[],highWindows=false,windowStart=.94){
  const [l,r,n,s]=ext,x=xAxis(side),th=.27,edge=rectEdges(ext)[side]-dir[side]*th*.5
  const from=x?n+th:l,to=x?s-th:r,len=to-from
  const doors=ports.filter(([q])=>q===side).map(([,c,w])=>[c,w,0,highWindows?2.9:2.71] as const)
  const count=Math.max(2,Math.floor(len/(highWindows?6.3:6.55)))
  const windows:Opening[]=Array.from({length:count},(_,i)=>[from+len*(i+.68)/(count+.41),
    Math.min(highWindows?4.34:2.68,len/(1.31*count)),highWindows?2.58:windowStart,highWindows?5.24:2.57])
  const holes=[...doors,...windows.filter(([o,w])=>doors.every(([c,span])=>Math.abs(o-c)>(w+span)*.5+.42))]
    .sort((a,b)=>a[0]-b[0])
  g.face(x?'z':'x',edge,from,to,y,top,holes,'wall',th)
}

function shell(p:Plan):SchoolPart{
  const ext=p.extent,[l,r,n,s]=ext,g=builder(),{low,high}=scan(...ext)
  const base=high+.135,upper=p.upper?base+p.wall:undefined
  const top=(upper??base)+(p.upper??p.wall),slab=.245
  foundation(g,l,r,n,s,base,low)
  let entryCanopy:CampHallBox|undefined
  for(const [side,mid,width] of p.doors){
    approach(g,side,rectEdges(ext)[side],mid,width,base)
    if(p.id==='teaching-block'&&side==='north'){
      // The cantilever sits above the lintel, not on the four upper roof bays.
      const span=width*.5+.95
      entryCanopy=g.solid('roof',mid-span,mid+span,n-2.6,n,base+2.88,base+3.10)
    }
  }
  for(const side of sides)face(g,ext,side,base,(upper??top)-slab,p.doors)
  const roofPieces:CampHallBox[]=[]
  const roof=(l:number,r:number,n:number,s:number,cap=top)=>{
    const b=g.solid('roof',l,r,n,s,cap-slab,cap)
    if(b)roofPieces.push(b)
  }
  let gallery:SchoolPart['gallery'],rooftop:SchoolPart['rooftop']
  if(upper){
    const steps=p.steps??[],z=[l,...steps.flatMap(q=>[q.l,q.r]),r]
    for(let i=1;i<z.length;i++){
      const a=z[i-1],b=z[i],stair=steps.find(p=>p.l===a&&p.r===b)
      if(stair){g.solid('floor',a,b,n,stair.n,upper-slab,upper);g.solid('floor',a,b,stair.s,s,upper-slab,upper)}
      else g.solid('floor',a,b,n,s,upper-slab,upper)
    }
    const stairs:CampHallStair[]=[],landings:Point[]=[]
    for(const q of steps){
      g.run(q.l,q.r,q.n,q.s,base,upper,q.up)
      stairs.push(g.stairs.at(-1)!)
      for(const x of [q.l-.081,q.r+.081])
        g.solid('rail',x-.074,x+.074,q.n,q.s,upper,upper+.93)
      const z=q.up==='z'?q.n-.073:q.s+.073
      g.solid('rail',q.l,q.r,z-.071,z+.071,upper,upper+.93)
      landings.push(at((q.l+q.r)*.5,q.up==='z'?q.s+1.27:q.n-1.27))
    }
    gallery={y:upper,stairs,landings}
    for(const side of sides)if(!p.recess||side!=='south')face(g,ext,side,upper,top-slab,[])
  }
  if(p.recess&&upper){
    // Recessed lower roof bay across the southern center. The visible
    // setback is a real clean cap, not a false opening through the shell.
    const a=-71.3,b=-55.4,c=-49.6,drop=top-.86
    roof(l,a,n,s);roof(b,r,n,s);roof(a,b,n,c);roof(a,b,c,s,drop)
    const atS=s-.135,th=.27
    g.face('x',atS,l,a,upper,top-slab,[[-85.2,2.7,.94,2.56],[-77.4,2.4,.94,2.56]],'wall',th)
    g.face('x',atS,a,b,upper,drop-slab,[[-66.2,2.62,.92,2.21],[-59.0,2.4,.92,2.21]],'wall',th)
    g.face('x',atS,b,r,upper,top-slab,[[-50.45,2.62,.94,2.56],[-42.3,2.44,.94,2.56]],'wall',th)
    g.solid('wall',a,a+.19,c,s,drop,top-slab)
    g.solid('wall',b-.19,b,c,s,drop,top-slab)
    g.solid('wall',a+.19,b-.19,c,c+.19,drop,top-slab)

    // Shallow solid forms, not another storey. Inset the darker lids to
    // leave a pale rim and keep both clear of the walk along the north edge.
    const block=(x:number,z:number)=>{
      const w=3.8,d=8,rim=.16,y=top+1.85
      const body=g.solid('wall',x,x+w,z,z+d,top,y)!
      const cap=g.solid('roof',x+rim,x+w-rim,z+rim,z+d-rim,y,y+.09)!
      return {body,cap}
    }
    // Keep a central passage to the lowered courtyard bay.
    const mid=(a+b)/2
    const guard=(start:number,end:number)=>g.solid('rail',start,end,c-.25,c-.155,top,top+.84)!
    rooftop={blocks:[block(-77.2,-69),block(-54.2,-68.7)],
      rails:[guard(a+.4,mid-1.65),guard(mid+1.65,b-.4)]}
  }else roof(l,r,n,s)
  // An authored spectator bank inside the existing side hall. Keep
  // the door swing, outside profile, and through-floor level unchanged.
  const spectatorTreads=p.id==='west-teaching-wing'
    ? Array.from({length:3},(_,i)=>g.solid('floor',-103-.625*(i+1),-103-.625*i,-62,-52,base,base+.16*(i+1))!)
    :undefined
  return {id:p.id,group:p.group,finish:p.finish,base,roof:roofPieces[0],roofPieces,bounds:bounds(g),walls:g.walls,
    floors:g.floors,stairs:g.stairs,doors:g.doors,entry:g.doors[0].entry,gallery,spectatorTreads,entryCanopy,rooftop}
}

function poolAnnex():SchoolPart{
  const extent=[-122.3,-99.6,-30.5,.17] as const,[l,r,n,s]=extent,g=builder(),{low,high}=scan(...extent)
  // The drained basin lies below the surrounding deck but always above
  // the existing landscape. There is no terrain excavation or water logic.
  const bed=high+.115,deck=bed+1.49,cap=deck+6.02,slab=.28
  const a=l+4.02,b=r-4.24,c=n+5.21,d=s-4.84
  foundation(g,l,r,n,s,bed,low)
  const edges:CampHallBox[]=[]
  for(const [i,j,k,m] of [[l,a,n,s],[b,r,n,s],[a,b,n,c],[a,b,d,s]])
    edges.push(g.solid('floor',i,j,k,m,bed,deck)!)
  const doorPlans:readonly DoorPlan[]=[['north',-112.15,4.38],['south',-109.15,4.13],['west',-11.38,3.07]]
  for(const [side,mid,width] of doorPlans)approach(g,side,rectEdges(extent)[side],mid,width,deck)
  for(const side of sides)face(g,extent,side,deck,cap-slab,doorPlans,true)
  const steps:CampHallStair[]=[],rails:CampHallBox[]=[],landings:Point[]=[],entries:Point[]=[]
  const [ax,bx]=[-114.13,-108.15],nW=2.72,sW=2.58,len=4.60
  g.run(ax-nW*.5,ax+nW*.5,c,c+len,bed,deck,'-z')
  steps.push(g.stairs.at(-1)!);entries.push(at(ax,c-1.12));landings.push(at(ax,c+len+1.24))
  g.run(bx-sW*.5,bx+sW*.5,d-len,d,bed,deck,'z')
  steps.push(g.stairs.at(-1)!);entries.push(at(bx,d+1.12));landings.push(at(bx,d-len-1.26))
  const rail=(l:number,r:number,n:number,s:number)=>{
    const p=g.solid('rail',l,r,n,s,deck,deck+.79)
    if(p)rails.push(p)
  }
  rail(a-.14,a,c,d);rail(b,b+.14,c,d)
  rail(a,ax-nW*.5,c-.14,c);rail(ax+nW*.5,b,c-.14,c)
  rail(a,bx-sW*.5,d,d+.14);rail(bx+sW*.5,b,d,d+.14)
  // Inset on the side without an exterior door. Keep the old pool
  // deck and its two descending flights separate from this upper walk.
  const gl=-103.55,gr=-100.35,gn=-19.5,gs=-7,sl=-101.98,sn=-27
  const level=deck+2.60
  g.run(sl,gr,sn,gn,deck,level,'z')
  const galleryStair=g.stairs.at(-1)!
  const galleryDeck=g.solid('floor',gl,gr,gn,gs,level-.245,level)!
  const guards:CampHallBox[]=[]
  const guard=(l:number,r:number,n:number,s:number,y:number)=>{
    guards.push(g.solid('rail',l,r,n,s,y,y+1.18)!)
  }
  guard(gl,gl+.095,gn,gs,level)
  guard(gr-.095,gr,gn,gs,level)
  guard(gl,gr,gs-.095,gs,level)
  guard(gl,sl+.095,gn,gn+.095,level)
  const count=5
  for(let i=0;i<count;i++){
    const a=sn+(gn-sn)*i/count,b=sn+(gn-sn)*(i+1)/count
    const y=deck+(level-deck)*i/count
    guard(sl,sl+.095,a,b,y)
    guard(gr-.095,gr,a,b,y)
  }
  const gallery={deck:galleryDeck,stair:galleryStair,rails:guards,
    foot:at((sl+gr)/2,sn-1.12),landing:at((sl+gr)/2,gn+1.18)}
  const roof=g.solid('roof',l,r,n,s,cap-slab,cap)!
  return {id:'dry-basin-annex',group:'annex',base:deck,roof,roofPieces:[roof],bounds:bounds(g),finish:'dark-brick',
    walls:g.walls,floors:g.floors,stairs:g.stairs,doors:g.doors,entry:g.doors[0].entry,
    poolGallery:gallery,basin:{outline:outline(l,r,n,s),interior:outline(a,b,c,d),bed,deck,edge:edges,rails,steps,landings,entries}}
}
let schoolParts:readonly SchoolPart[]|undefined
export function exteriorSchoolParts(){return schoolParts??=[...plans.map(shell),poolAnnex()]}
let school:SchoolCampus|undefined
export function exteriorSchool():SchoolCampus{
  if(!school){
    const parts=exteriorSchoolParts(),main=parts[0],annex=parts.at(-1)!
    const b=annex.basin!,r=annex.roof
    const paving=[rect(-123,-22,-108,-76),rect(-123,-24,-36,8),rect(55,170,35,62)]
    school={centre,bounds:exteriorSchoolArea,parts,annex,base:main.base,upper:main.gallery!.y,entry:north,
      walls:parts.flatMap(p=>p.walls),floors:parts.flatMap(p=>p.floors),stairs:parts.flatMap(p=>p.stairs),
      paving,clearings:[...parts.map(p=>p.bounds),...paving],waypoints:paths.campusLoop,
      gym:{...rect(-122.3,-99.6,-30.5,.17),level:b.deck,head:r.y+r.h*.5-b.deck},
      skylight:rect(-71.3,-55.4,-49.6,-37.5)}
  }
  return school
}

export function exteriorSchoolPoolArrival(){return {...exteriorSchool().annex.entry,yaw:Math.PI}}
