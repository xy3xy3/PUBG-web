import {exteriorHeight} from './exteriorElevation.js'
import {paiNanFrame,paiNanToWorld} from './exteriorPaiNanFrame.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'
import type {CampOutworkDoor} from './exteriorCampOutworks.js'

export {paiNanFrame,paiNanToWorld,paiNanToLocal} from './exteriorPaiNanFrame.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Bank='west'|'east'
type Face='north'|'south'|'west'|'east'
type Flavor='stilt'|'masonry'|'market'
type Finish='timber'|'plaster'|'blue'|'rust'
type Pitch=Readonly<{h:number;a:number;c:number}>
type Opening=Readonly<{offset:number;width:number;sill?:number;head?:number}>
type Plan=Readonly<{
  id:string;bank:Bank;style:Flavor;finish:Finish;x:number;z:number;w:number;d:number
  closed?:boolean;two?:boolean;deck?:boolean;h?:number
}>
export type PaiNanRoofPiece=Readonly<{box:CampHallBox;pitch:Pitch;role:'body'|'cover'}>
export type PaiNanDoor=CampOutworkDoor&Readonly<{side:Face;kind:'gallery'|'ground'}>
export type PaiNanBuilding=CampHall&Readonly<{
  id:string;bank:Bank;style:Flavor;finish:Finish;bounds:Bounds;footprint:Bounds;closed:boolean
  base:number;roof:CampHallBox;pitch:Pitch;roofPieces?:readonly PaiNanRoofPiece[];doors:readonly PaiNanDoor[]
  upper?:Readonly<{y:number;stair:CampHallStair;landing:Point}>
}>

const {min,max,ceil}=Math
const at=(x:number,z:number):Point=>({x,z})
const square=(l:number,r:number,n:number,s:number):Bounds=>({x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n})
// Model geometry is local x=u, z=v. Render and collision apply the one frame.
// These bounds are for the room broad phase, never a terrain or road edit.
export const exteriorPaiNanLocalArea=square(-67,66,-85.5,83)
const corners=[-1,1].flatMap(i=>[-1,1].map(j=>paiNanToWorld(
  exteriorPaiNanLocalArea.x+i*exteriorPaiNanLocalArea.w*.5,
  exteriorPaiNanLocalArea.z+j*exteriorPaiNanLocalArea.d*.5)))
export const exteriorPaiNanArea=square(min(...corners.map(p=>p.x)),max(...corners.map(p=>p.x)),
  min(...corners.map(p=>p.z)),max(...corners.map(p=>p.z)))
const ground=(x:number,z:number)=>{const q=paiNanToWorld(x,z);return exteriorHeight('sanhok',q.x,q.z)}
const vectors:Record<Face,readonly [number,number]>={north:[0,-1],south:[0,1],west:[-1,0],east:[1,0]}
const ascents:Record<Face,CampHallStair['up']>={north:'z',south:'-z',west:'x',east:'-x'}

// The near-water rows, orange dirt aisles and deeper western yards are
// reference-informed. These are original staggered footprints and interiors.
const plans:readonly Plan[]=[
  {id:'west-landing-house',bank:'west',style:'stilt',finish:'timber',x:-22.9,z:-12.7,w:10.7,d:11.6,deck:true},
  {id:'west-north-terrace',bank:'west',style:'stilt',finish:'timber',x:-24.2,z:-58.7,w:12.2,d:14.6,deck:true,h:2.91},
  {id:'west-fish-market',bank:'west',style:'market',finish:'rust',x:-24.75,z:-24.9,w:11.8,d:7.95,h:2.67},
  {id:'west-kettle-house',bank:'west',style:'stilt',finish:'rust',x:-25.5,z:2.5,w:11.5,d:12.55,deck:true},
  {id:'west-riverside-plaster',bank:'west',style:'masonry',finish:'plaster',x:-24.9,z:18.6,w:12.2,d:12.7,h:2.80},
  {id:'west-bridge-row',bank:'west',style:'stilt',finish:'timber',x:-25.1,z:51.8,w:12.6,d:12.90,deck:true},
  {id:'west-south-shed',bank:'west',style:'stilt',finish:'timber',x:-23.0,z:70.1,w:9.4,d:11.2,closed:true},
  {id:'west-drying-room',bank:'west',style:'masonry',finish:'plaster',x:-23.1,z:-74.2,w:8.8,d:8.4,closed:true,h:2.55},

  {id:'east-river-cottage',bank:'east',style:'stilt',finish:'timber',x:23.8,z:-58.1,w:11.3,d:12.5,deck:true,h:2.82},
  {id:'east-north-store',bank:'east',style:'stilt',finish:'rust',x:22.8,z:-73.7,w:8.9,d:9.4,closed:true},
  {id:'east-bend-porch',bank:'east',style:'stilt',finish:'timber',x:26.4,z:-21.9,w:12.25,d:12.8,deck:true},
  {id:'east-town-plaster',bank:'east',style:'masonry',finish:'plaster',x:25.5,z:-5.0,w:11.9,d:12.3,h:2.81},
  {id:'east-low-veranda',bank:'east',style:'stilt',finish:'rust',x:26.0,z:12.3,w:10.8,d:11.9,deck:true},
  {id:'east-mid-shelter',bank:'east',style:'market',finish:'blue',x:25.9,z:25,w:10.3,d:7.1,h:2.61},
  {id:'east-bridge-house',bank:'east',style:'stilt',finish:'timber',x:25.0,z:51.0,w:11.6,d:11.8,deck:true},
  {id:'east-south-dwelling',bank:'east',style:'stilt',finish:'rust',x:25.2,z:69.5,w:10.1,d:11.8,closed:true},

  {id:'west-blue-house',bank:'west',style:'masonry',finish:'blue',x:-54.2,z:-55.9,w:16.4,d:21.25,two:true},
  {id:'west-wide-court',bank:'west',style:'masonry',finish:'plaster',x:-52.6,z:-18.4,w:18.3,d:17.1,h:3.29},
  {id:'west-south-court',bank:'west',style:'masonry',finish:'blue',x:-51.4,z:17.1,w:17.8,d:15.8,closed:true,h:3.28},
  {id:'west-outer-store',bank:'west',style:'masonry',finish:'rust',x:-52.7,z:58.3,w:17.8,d:19.4,closed:true,h:3.63},
  {id:'east-tile-house',bank:'east',style:'masonry',finish:'plaster',x:52.35,z:-54.25,w:17.8,d:20.50,two:true},
  {id:'east-market',bank:'east',style:'market',finish:'blue',x:48.6,z:2.05,w:15.2,d:16.3,h:3.31},
  {id:'east-long-court',bank:'east',style:'masonry',finish:'plaster',x:48.8,z:58.4,w:17.9,d:18.0,closed:true,h:3.27},
]

function building(p:Plan):PaiNanBuilding{
  const {x,z,w,d,style}=p,x1=-w/2,x2=w/2,z1=-d/2,z2=d/2,th=.22
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:PaiNanDoor[]=[]
  const h=(a:number,b:number)=>ground(x+a,z+b)
  function box(group:CampHallBox[],kind:CampHallBox['kind'],l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r<=l||s<=n||hi<=lo)return
    const b:CampHallBox={kind,x:x+(l+r)*.5,z:z+(n+s)*.5,w:r-l,d:s-n,y:(lo+hi)*.5,h:hi-lo}
    group.push(b);return b
  }
  let lo=Infinity,hi=-Infinity
  const nx=ceil(w/.45),nz=ceil(d/.45)
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const y=h(x1+w*i/nx,z1+d*j/nz);lo=min(lo,y);hi=max(hi,y)
  }
  const stilt=style==='stilt',open=style==='market',closed=!!p.closed
  const base=hi+(stilt?.45:open?.18:.15),room=p.h??(stilt?2.96:3.15)
  const upperY=base+room,cap=upperY+(p.two?2.62:0),deck=.23
  box(floors,stilt?'floor':'foundation',x1,x2,z1,z2,stilt?base-deck:lo-.13,base)
  if(stilt)for(const u of [x1+.35,0,x2-.35])for(const v of [z1+.38,z2-.38]){
    const leg=.12
    box(walls,'column',u-leg,u+leg,v-leg,v+leg,h(u,v)-.113,base-deck)
  }

  function face(side:Face,atY:number,top:number,openings:readonly Opening[]){
    const horizontal=side==='north'||side==='south'
    const a=horizontal?x1:z1+th,b=horizontal?x2:z2-th
    const wall=side==='north'?z1:side==='south'?z2-th:side==='west'?x1:x2-th
    const panel=(from:number,to:number,low:number,high:number,kind:CampHallBox['kind'])=>
      horizontal?box(walls,kind,from,to,wall,wall+th,low,high):box(walls,kind,wall,wall+th,from,to,low,high)
    let current=a
    for(const o of [...openings].sort((i,j)=>i.offset-j.offset)){
      const l=o.offset-o.width/2,r=o.offset+o.width/2
      panel(current,l,atY,top,'wall')
      panel(l,r,atY,atY+(o.sill??0),'sill')
      panel(l,r,atY+(o.head??2.38),top,'lintel')
      current=r
    }
    panel(current,b,atY,top,'wall')
  }

  const inSide:Face=p.bank==='west'?'west':'east',riverSide:Face=p.bank==='west'?'east':'west'
  // Avoid claiming the river as dry: only short raised galleries face it.
  // Small closed rear silhouettes never expose fake ground-level doors.
  const chosen:{side:Face;offset:number;width:number;gallery?:boolean}[]=closed?[]:
    open?[{side:inSide,offset:0,width:3.26},
      {side:p.id==='west-fish-market'?'north':p.id==='east-mid-shelter'?'south':riverSide,offset:0,width:3.24}]:
    stilt?[{side:inSide,offset:0,width:2.02},...(p.deck?[{side:riverSide,offset:-.42,width:1.94,gallery:true}]:[])]:
    [{side:inSide,offset:.42,width:2.16},{side:'south',offset:p.bank==='west'?-.72:.73,width:2.06}]

  if(!open){
    for(const f of Object.keys(vectors) as Face[]){
      const [dx]=vectors[f],size=dx?d:w
      const exits=chosen.filter(o=>o.side===f).map(o=>({offset:o.offset,width:o.width}))
      const windows:Opening[]=closed?[]:[-size*.237,size*.244].map(offset=>({
        offset,width:style==='masonry'?1.77:1.49,sill:style==='masonry'?1.03:1.10,head:2.28,
      })).filter(o=>exits.every(q=>Math.abs(q.offset-o.offset)>(q.width+o.width)*.5+.33))
      face(f,base,upperY-(p.two?deck:.19),[...exits,...windows])
      if(p.two)face(f,upperY,cap-.19,[-size*.27,0,size*.26].map(offset=>({offset,width:1.72,sill:.98,head:2.36})))
    }
  }else{
    for(const u of [x1+.37,x2-.37])for(const v of [z1+.36,z2-.36]){
      box(walls,'column',u-.14,u+.14,v-.14,v+.14,base,cap-.19)
    }
    const north=chosen.find(o=>o.side==='north')
    if(north){
      const half=(north.width+.66)*.5
      box(walls,'sill',x1+.42,north.offset-half,z1+.54,z1+1.10,base,base+.54)
      box(walls,'sill',north.offset+half,x2-.42,z1+.54,z1+1.10,base,base+.54)
    }else box(walls,'sill',x1+.42,x2-.42,z1+.54,z1+1.10,base,base+.54)
  }

  for(const door of chosen){
    const [dx,dz]=vectors[door.side],o=door.offset
    const a=dx*x2+(dz?o:0),b=dz*z2+(dx?o:0)
    const show=door.gallery?2.54:stilt?.60:.34
    const q=a+dx*show,r=b+dz*show,wide=(door.width+(door.gallery?1.81:.57))*.5
    const slab=(kind:CampHallBox['kind'],as:number,bs:number,ae:number,be:number,y0:number,y1:number)=>
      dx?box(floors,kind,min(as,ae),max(as,ae),bs-wide,bs+wide,y0,y1):
        box(floors,kind,as-wide,as+wide,min(bs,be),max(bs,be),y0,y1)
    slab('floor',a,b,q,r,base-deck,base)
    if(door.gallery){
      const stepIn=show-.35
      const post=a+dx*stepIn
      for(const v of [b-wide+.25,b+wide-.25])
        box(walls,'column',post-.10,post+.10,v-.10,v+.10,h(post,v)-.1,base-deck)
      const rim=q-dx*.095
      box(walls,'rail',rim-.06,rim+.06,b-wide,b+wide,base,base+.70)
      doors.push({side:door.side,kind:'gallery',entry:at(x+q-dx*.91,z+r-dz*.91),inside:at(x+a-dx*1.09,z+b-dz*1.09),width:door.width})
    }else{
      const bottom=(run:number)=>{
        const a=q+dx*run,b=r+dz*run
        return min(h(a,b),h(a+dz*wide,b+dx*wide),h(a-dz*wide,b-dx*wide))
      }
      let run=1.47
      for(;run<4.67&&base-bottom(run)>.36*run;run+=.20){}
      stairs.push({x:x+q+dx*run*.5,z:z+r+dz*run*.5,w:dx?run:2*wide,d:dz?run:2*wide,
        low:min(base-.025,bottom(run)+.025),high:base,up:ascents[door.side]})
      doors.push({side:door.side,kind:'ground',entry:at(x+q+dx*(run+.69),z+r+dz*(run+.69)),
        inside:at(x+a-dx*1.13,z+b-dz*1.13),width:door.width})
    }
  }

  let upper:PaiNanBuilding['upper']
  if(p.two){
    const c=-w*.22,hw=1.16,n=z1+2.54,s=z2-2.42
    const floor=(l:number,r:number,n:number,s:number)=>box(floors,'floor',l,r,n,s,upperY-deck,upperY)
    floor(x1,c-hw,z1,z2);floor(c+hw,x2,z1,z2);floor(c-hw,c+hw,z1,n);floor(c-hw,c+hw,s,z2)
    const stair={x:x+c,z:z+(n+s)*.5,w:hw*2,d:s-n,low:base,high:upperY,up:'-z'} as const
    stairs.push(stair)
    for(const u of [c-hw,c+hw])
      box(walls,'rail',u-.065,u+.065,n,s,upperY,upperY+.84)
    box(walls,'rail',c-hw+.065,c+hw-.065,s,s+.13,upperY,upperY+.82)
    upper={y:upperY,stair,landing:at(x+c,z+n-.92)}
  }

  const eave=style==='market'?.41:.39
  const roof=box(floors,'roof',x1-eave,x2+eave,z1-eave,z2+eave,cap-.19,cap)!
  const linkedWest=p.id==='west-wide-court'||p.id==='west-south-court'
  // The two retained shells read as one long stepped back-row group.
  // Give them longer ridges along the local river axis, not
  // the same short cross-ridge repeating on both sides of the village.
  const pitch=linkedWest?{h:p.id==='west-wide-court'?.92:1.04,a:0,c:roof.d*.381}:
    {h:style==='market'?.61:stilt?1.08:p.two?1.15:.92,
      a:w>=d?w*.286:0,c:d>w?d*.292:0}
  let roofPieces:readonly PaiNanRoofPiece[]|undefined
  if(linkedWest){
    const pieces:PaiNanRoofPiece[]=[{box:roof,pitch,role:'body'}]
    if(p.id==='west-wide-court'){
      // Shared dry, open-sided roof section across the old gap; the
      // independent rooms, true portal ramps and native ground stay
      // where they are. A recessed edge leaves the roof joints visible.
      const l=-57.6,r=-44.38,n=-9.46,s=8.81
      const level=cap-.18,soffit=level-.19
      const cover=box(floors,'roof',l-x,r-x,n-z,s-z,soffit,level)!
      pieces.push({box:cover,pitch:{h:.78,a:0,c:5.92},role:'cover'})
      for(const u of [l+.23,r-.25])for(const v of [-6.7,8.64]){
        const a=u-x,b=v-z
        box(walls,'column',a-.125,a+.125,b-.125,b+.125,h(a,b)-.15,soffit)
      }
    }
    roofPieces=pieces
  }
  let l=Infinity,r=-Infinity,n=Infinity,s=-Infinity
  for(const b of [...walls,...floors,...stairs]){
    l=min(l,b.x-b.w*.5);r=max(r,b.x+b.w*.5);n=min(n,b.z-b.d*.5);s=max(s,b.z+b.d*.5)
  }
  return {id:p.id,bank:p.bank,style,finish:p.finish,closed,bounds:square(l,r,n,s),footprint:square(x+x1,x+x2,z+z1,z+z2),
    entry:doors[0]?.entry??at(x,z),doors,walls,floors,stairs,base,roof,pitch,...roofPieces&&{roofPieces},upper}
}

let village:readonly PaiNanBuilding[]|undefined
export function exteriorPaiNan():readonly PaiNanBuilding[]{
  return village??=plans.map(building)
}

export function exteriorPaiNanRoofHeight(box:CampHallBox,x:number,z:number){
  let pitch:Pitch|undefined
  for(const b of exteriorPaiNan()){
    if(b.roof===box){pitch=b.pitch;break}
    const piece=b.roofPieces?.find(p=>p.box===box)
    if(piece){pitch=piece.pitch;break}
  }
  if(!pitch)return
  const {h,a,c}=pitch,w=box.w*.5,d=box.d*.5
  return box.y+box.h*.5+h*max(0,min(1,(w-Math.abs(box.x-x))/(w-a),(d-Math.abs(box.z-z))/(d-c)))
}

const entry=at(-36.75,-37)
const lanes=[
  square(-39.47,-34.83,-76.9,76.8),square(34.75,39.27,-77.16,74.8),
  square(-56.3,-16.5,-39.60,-34.55),square(16.5,53.01,-39.61,-34.57),
  square(-58.10,-16.5,34.48,39.39),square(16.5,70.6,34.50,39.43),
  square(-44.58,-34.87,-13.26,-7.16),square(34.69,42.2,-8.25,-2.13),
  square(-46.32,-34.71,52.36,56.78),square(34.71,45.2,47.01,53.27),
]
const waypoints=[
  entry,at(-24,-37),at(0,-37),at(27,-37),at(37,-37),at(37,37),
  at(25,37),at(0,37),at(-23,37),at(-37,37),at(-37,-37),entry,
]
const vista=[at(-37,37),at(-37,74),at(-38,81),at(-39,89)]
export function exteriorPaiNanRoutes(){return {entry,waypoints,vista,paving:lanes}}

/** Arrive on the dry cross-lane with an unobstructed view of the north span. */
export function exteriorPaiNanArrival(){
  return {...paiNanToWorld(entry.x,entry.z),yaw:Math.atan2(paiNanFrame.ux,-paiNanFrame.uz)}
}
