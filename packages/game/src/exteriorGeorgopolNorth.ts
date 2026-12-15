import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Opening=readonly [mid:number,width:number,sill?:number,head?:number]
type Pitch=Readonly<{h:number;a:number;c:number}>
type Side='north'|'south'
type Door=Readonly<{entry:Point;inside:Point;width:number}>
export type NorthResidence=CampHall&Readonly<{
  id:string;finish:'red-brick'|'white-plaster'|'grey-plaster'|'ochre-plaster';
  bounds:Bounds;base:number;upper?:number;roof:CampHallBox;pitch?:Pitch;doors:readonly Door[]
}>
export type GeorgopolNorth=CampHall&Readonly<{
  centre:Point;bounds:Bounds;street:Bounds;houses:readonly NorthResidence[];
  paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Georgopol')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:x+centre.x,z:z+centre.z})
const rect=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
const ground=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight('br',p.x,p.z)}
export const exteriorGeorgopolNorthArea:Bounds=rect(35,119,-217,-132)

type Plan=Readonly<{
  id:string;finish:NorthResidence['finish'];l:number;r:number;n:number;s:number;
  north:number;south:number;peak?:number;ridge?:number;height:number
}>
// Two rows of original plots at different setbacks and grades. The north lane
// is left at its surveyed slope. Neither the old road, west bridge,
// riverside grass nor the separate south freight yard is modified.
const plans:readonly Plan[]=[
  {id:'brick-porch',finish:'red-brick',l:43,r:58,n:-172,s:-162,north:49.60,south:50.5,
    peak:1.52,ridge:.68,height:3.27},
  {id:'court-flats',finish:'white-plaster',l:64,r:80,n:-176,s:-162,north:69.55,south:70.0,
    height:3.47},
  {id:'short-stoop',finish:'grey-plaster',l:90.5,r:103,n:-173.65,s:-161.9,north:96.3,south:96.0,
    peak:1.29,ridge:.40,height:3.14},
  {id:'garden-house',finish:'ochre-plaster',l:64.4,r:79.1,n:-146,s:-136.65,north:70.8,south:71.2,
    peak:1.75,ridge:.82,height:3.04},
  {id:'lantern-flats',finish:'grey-plaster',l:64,r:80,n:-211,s:-197,north:69.55,south:70,
    height:3.22},
]

function buildResidence(p:Plan):NorthResidence{
  const {l,r,n,s}=p,w=r-l,d=s-n,flat=p.peak===undefined
  const rear=p.id==='lantern-flats'
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:Door[]=[]
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
    const y=ground(l+w*i/24,n+d*j/24);lo=Math.min(lo,y);hi=Math.max(hi,y)
  }
  const base=hi+(p.id==='brick-porch'?.21:.18),upper=base+p.height
  const slab=.23,cap=base+p.height*(flat?2:1),side=.27
  function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r<=l||s<=n||hi<=lo)return
    const parts=kind==='floor'||kind==='foundation'||kind==='roof'?floors:walls
    parts.push({kind,...rect(l,r,n,s),y:(lo+hi)/2,h:hi-lo})
  }
  function face(axis:'x'|'z',at:number,start:number,end:number,y:number,top:number,open:readonly Opening[],
      kind:Kind='wall',thick=side){
    const panel=(a:number,b:number,lo:number,hi:number,k:Kind)=>{
      if(axis==='x')solid(k,a,b,at-thick/2,at+thick/2,lo,hi)
      else solid(k,at-thick/2,at+thick/2,a,b,lo,hi)
    }
    let last=start
    for(const [mid,w,sill=0,head=sill?2.36:2.53] of open){
      const a=mid-w/2,b=mid+w/2
      panel(last,a,y,top,kind);panel(a,b,y,y+sill,'sill');panel(a,b,y+head,top,'lintel')
      last=b
    }
    panel(last,end,y,top,kind)
  }
  solid('foundation',l,r,n,s,lo-.31,base)
  function outside(face:Side,x:number,width:number,depth:number){
    const z=face==='north'?n:s,sign=face==='north'?-1:1
    const edge=z+sign*depth,span=width+.62
    solid('foundation',x-span/2,x+span/2,Math.min(z,edge),Math.max(z,edge),
      Math.min(base-.24,ground(x,edge)-.18),base)
    let run=1.55
    for(;run<5.9&&(base-ground(x,edge+sign*run))/run>.37;run+=.35){}
    const end=edge+sign*run,low=Math.min(base-.035,ground(x,end)+.019)
    stairs.push({...rect(x-span/2,x+span/2,Math.min(edge,end),Math.max(edge,end)),
      low,high:base,up:face==='north'?'z':'-z'})
    doors.push({entry:at(x,end+sign*.72),inside:at(x,z-sign*1.12),width})
  }

  const port=flat?2.58:2.22
  outside('south',p.south,port,flat?1.10:.86)
  outside('north',p.north,port,p.id==='garden-house'?1.10:.81)
  const window=flat?1.03:.94
  function openings(side:Side,y:number):Opening[]{
    const m=p[side],door:Opening=y===base?[m,port]:[m,port-.18,window,2.33]
    // The rear east room has its own narrow bay clear of the partition.
    if(rear){
      const east:Opening=[r-1.6,1.9,window]
      return side==='south'?[[l+2.15,2.4,window],door,east]:[door,east]
    }
    return [...[l+w*.23,l+w*.75].filter(q=>Math.abs(q-m)>port/2+1.20+.45)
      .map(q=>[q,2.40,window] as Opening),door].sort((a,b)=>a[0]-b[0])
  }
  for(const y of flat?[base,upper]:[base]){
    const top=(y===base&&flat?upper:cap)-slab
    face('x',n+side/2,l,r,y,top,openings('north',y))
    face('x',s-side/2,l,r,y,top,openings('south',y))
    for(const i of [l+side/2,r-side/2])
      face('z',i,n+side,s-side,y,top,rear?[[n+d*.68,2.86,.98]]:[[n+d*.26,2.25,.98],[n+d*.74,2.37,.98]])
  }
  if(flat){
    // The stair and the bridge around its opening connect both rooms and
    // the main balcony. The south end has a clear turning landing.
    const x=l+10.5,hw=1.37,a=n+2.5,b=s-4.2
    solid('floor',l,x-hw,n,s,upper-slab,upper)
    solid('floor',x+hw,r,n,s,upper-slab,upper)
    solid('floor',x-hw,x+hw,n,a,upper-slab,upper)
    solid('floor',x-hw,x+hw,b,s,upper-slab,upper)
    stairs.push({...rect(x-hw,x+hw,a,b),low:base,high:upper,up:'z'})
    for(const i of [x-hw-.09,x+hw+.09])face('z',i,a,b,upper,upper+.88,[],'rail',.14)
    face('x',a-.09,x-hw-.16,x+hw+.16,upper,upper+.88,[],'rail',.15)
    for(const y of [base,upper]){
      const top=(y===base?upper:cap)-slab
      if(rear){
        // A screened west alcove and a narrow east room off the back
        // landing, leaving the full south room open to the courtyard.
        face('x',n+6.35,l+side,l+4.37,y,top,[[l+2.34,1.78]],'partition',.16)
        face('z',r-2.9,n+side,s-side,y,top,[[n+4.2,2.3]],'partition',.16)
        continue
      }
      face('z',67.88,n+.29,-172.8,y,top,[],'partition',.16)
      face('z',68.25,-170.35,s-.27,y,top,[[-166.0,2.33]],'partition',.16)
      face('z',77.1,n+.29,s-.27,y,top,[[-173.4,2.06],[-164.5,2.25]],'partition',.16)
      solid('sill',64.55,66.76,-168.87,-167.14,y,y+.78)
    }
    // Convert the front upstairs window along the central wall into a
    // full-height balcony opening (the house shares the actual boundary).
    const doorX=p.south
    for(let k=walls.length-1;k>=0;k--){
      const b=walls[k]
      if(b.kind==='sill'&&Math.abs(b.x-at(doorX,0).x)<1e-6&&
          Math.abs(b.z-at(0,s-side/2).z)<1e-6&&b.y>upper)walls.splice(k,1)
    }
    const [west,east,depth]=rear?[67.5,72.5,2.35]:[65.05,73.05,2.60]
    const porch=rect(west,east,s,s+depth)
    const rail=rear?2.23:2.48
    solid('floor',west,east,s,s+depth,upper-slab,upper)
    face('x',s+rail,rear?67.54:65.09,rear?72.46:73.01,upper,upper+1.00,[],'rail',.13)
    for(const x of rear?[67.58,72.42]:[65.13,72.97]){
      face('z',x,s+.02,s+rail,upper,upper+1.00,[],'rail',.13)
      const z=porch.z-centre.z+.62
      solid('column',x-.15,x+.15,z-.16,z+.16,ground(x,z)-.10,upper-slab)
    }
  }else{
    const top=cap-slab
    face('z',l+w*.67,n+.29,s-.28,base,top,[[n+d*.48,2.24]],'partition',.18)
    solid('sill',l+.45,l+2.14,n+1.3,n+2.67,base,base+.73)
    const q=p.id==='garden-house'?n-.65:s+.61
    const x=p.id==='garden-house'?p.north:p.south
    solid('roof',x-2.15,x+2.15,q-.7,q+.7,base+2.48,base+2.74)
    for(const i of [x-1.9,x+1.9]){
      const z=q+(q<n?-.49:.48)
      solid('column',i-.12,i+.12,z-.12,z+.12,ground(i,z)-.13,base+2.48)
    }
  }

  solid('roof',l-.39,r+.39,n-.36,s+.36,cap-slab,cap)
  const roof=floors.at(-1)!,shape=p.peak===undefined?undefined:{
    h:p.peak,a:roof.w>=roof.d?Math.max(0,(roof.w-roof.d)*.5+(p.ridge??0)):0,
    c:roof.d>roof.w?Math.max(0,(roof.d-roof.w)*.5+(p.ridge??0)):0}
  const entry=doors[p.id==='garden-house'?1:0].entry
  let ax=Infinity,bx=-Infinity,az=Infinity,bz=-Infinity
  for(const b of [...walls,...floors,...stairs]){
    ax=Math.min(ax,b.x-b.w*.5);bx=Math.max(bx,b.x+b.w*.5)
    az=Math.min(az,b.z-b.d*.5);bz=Math.max(bz,b.z+b.d*.5)
  }
  return {id:p.id,finish:p.finish,base,upper:flat?upper:undefined,roof,pitch:shape,doors,entry,walls,floors,stairs,
    bounds:{x:(ax+bx)*.5,z:(az+bz)*.5,w:bx-ax,d:bz-az}}
}

function buildDistrict():GeorgopolNorth{
  const houses=plans.map(buildResidence),street=rect(38,113,-158.5,-152),entry=at(38,-155.6)
  const paving=[street,rect(47,53,-163.3,-157.2),rect(66,72.6,-164,-157.4),rect(93,99,-163,-157.4),
    rect(67.4,74.6,-152.8,-145.8),rect(64,77,-136.67,-132.9),rect(67.5,72.5,-197,-193.2)]
  // Reserve only narrow grass paths and the small shared garden. Do
  // not paint or flatten a second road across the grade behind the homes.
  const clearings=[...houses.map(h=>h.bounds),...paving,rect(59.5,62.5,-192,-158),
    rect(83,87,-192,-158),rect(60,86,-194,-188),rect(68,71,-188,-179)]
  const waypoints=[entry,at(50.5,-155.6),at(70,-155.6),at(96,-155.6),at(108,-155.6),at(108,-148.4),at(72,-148.4)]
  return {centre,bounds:rect(40,106.5,-215,-131),street,houses,paving,clearings,entry,waypoints,
    walls:houses.flatMap(h=>h.walls),floors:houses.flatMap(h=>h.floors),stairs:houses.flatMap(h=>h.stairs)}
}

let district:GeorgopolNorth|undefined
export function exteriorGeorgopolNorth():GeorgopolNorth{return district??=buildDistrict()}
export function exteriorGeorgopolNorthArrival(){return {...exteriorGeorgopolNorth().entry,yaw:Math.PI/2}}
export function exteriorGeorgopolNorthRoofHeight(b:CampHallBox,x:number,z:number){
  if(b.kind!=='roof')return
  const profile=exteriorGeorgopolNorth().houses.find(p=>p.roof===b)?.pitch
  if(!profile)return
  const {h,a,c}=profile,w=b.w/2,d=b.d/2
  const f=Math.max(0,Math.min(1,(w-Math.abs(b.x-x))/(w-a),(d-Math.abs(b.z-z))/(d-c)))
  return b.y+b.h*.5+h*f
}
