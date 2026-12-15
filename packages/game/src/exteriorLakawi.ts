import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import {exteriorNetwork} from './exteriorElevation.js'
import {exteriorLakawiPanAprons,exteriorLakawiPanFrame,exteriorLakawiPanGrade,exteriorLakawiPans} from './exteriorLakawiPans.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

export {exteriorLakawiPanAprons,exteriorLakawiPanFrame,exteriorLakawiPans,exteriorLakawiPanDistance} from './exteriorLakawiPans.js'
export type LakawiBox=CampHallBox&Readonly<{yaw?:number}>
export type LakawiStair=CampHallStair&Readonly<{yaw?:number}>
type Pitch=Readonly<{h:number;a:number;c:number}>
type Style='hall'|'house'|'minor'|'shore'
export type LakawiBuilding=CampHall&Readonly<{
  id:string;finish:'salt-timber'|'pale-coast';style:Style
  base:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type LakawiBoardwalk=CampHall&Readonly<{
  id:string;zone:'north-pond'|'south-pond'|'north-shore'|'south-shore';bounds:Bounds;from:Point;to:Point
  grade:LakawiStair;floors:readonly LakawiBox[];walls:readonly LakawiBox[];stairs:readonly LakawiStair[]
}>
export type LakawiSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly LakawiBuilding[]
  boardwalk:LakawiBoardwalk;boardwalks:readonly LakawiBoardwalk[];plots:readonly Bounds[]
  pans:typeof exteriorLakawiPans;aprons:typeof exteriorLakawiPanAprons;shoreView:Point
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Lakawi')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorLakawiArea=rect(-79,96,-71.5,88.4)
export const exteriorLakawiFocus=at(-22,-17)
const entry=at(-34,25)
const pointHeight=(p:Point)=>exteriorLakawiPanGrade(p.x,p.z,exteriorNetwork('sanhok').height(p.x,p.z))
const position=(u:number,v:number,south=false)=>exteriorLakawiPanFrame.toWorld(u,v,south?5.25:0,south?6.25:0)
const bounds=(points:readonly Point[]):Bounds=>rect(Math.min(...points.map(p=>p.x))-centre.x,
  Math.max(...points.map(p=>p.x))-centre.x,Math.min(...points.map(p=>p.z))-centre.z,Math.max(...points.map(p=>p.z))-centre.z)

type HousePlan=Readonly<{
  id:string;shape:readonly [number,number,number,number];style:Style
  door?:readonly ['north'|'south'|'west'|'east',number,number][]
  raised?:boolean;cap:number;ridge:Pitch;deck?:number
}>

// Large landward hall, smaller bend house and a short staggered string
// towards the hill. Sea covers are separate and have no service passage.
const housePlans:readonly HousePlan[]=[
  {id:'salt-hall-west',shape:[-72.65,-55.4,5.1,47.5],style:'hall',raised:true,cap:3.74,ridge:{h:1.61,a:0,c:16.8},
    door:[['north',-64.4,3.18],['east',27.7,3.24],['south',-63.6,3.27]]},
  {id:'division-house',shape:[-54.5,-43.8,-9,1.2],style:'house',cap:2.98,ridge:{h:1.28,a:2.18,c:0},
    door:[['west',-4.9,2.38],['south',-49.35,2.37]]},
  {id:'path-cover-low',shape:[-75,-67,-25,-16],style:'minor',cap:2.58,ridge:{h:1.03,a:0,c:2.40},door:[['east',-20.4,2.7]]},
  {id:'path-small-roof',shape:[-66.2,-57.8,-37,-29],style:'minor',cap:2.62,ridge:{h:1.08,a:2.06,c:0},door:[['south',-62.1,2.36]]},
  {id:'path-cover-high',shape:[-62,-55,-50,-42],style:'minor',cap:2.54,ridge:{h:.80,a:0,c:2.12},door:[['south',-58.4,2.37]]},
  {id:'far-north-canopy',shape:[-13.7,-7.1,-66.4,-59.0],style:'minor',cap:2.55,ridge:{h:.73,a:0,c:1.86}},
  {id:'northeast-coast-shelter',shape:[77.3,94.3,-3.5,11],style:'shore',deck:2.94,cap:2.91,ridge:{h:1.37,a:4.47,c:0}},
  {id:'southeast-coast-shelter',shape:[53.9,72.1,46.6,60.8],style:'shore',deck:2.26,cap:2.75,ridge:{h:1.22,a:4.12,c:0}},
]

function house(p:HousePlan):LakawiBuilding{
  const g=builder(),[l,r,n,s]=p.shape
  const stilt=p.style==='shore'||p.raised,board=.23,th=.22
  let highest=-Infinity
  for(let i=0;i<=28;i++)for(let j=0;j<=36;j++)highest=Math.max(highest,ground(l+(r-l)*i/28,n+(s-n)*j/36))
  const base=p.deck??(stilt?highest+.49:g.foundation(l,r,n,s)),cap=base+p.cap,ceil=cap-.19
  const edge:Record<Door['side'],number>={north:n,south:s,west:l,east:r}
  if(stilt){
    g.solid('floor',l,r,n,s,base-board,base)
    const nPosts=p.style==='hall'?5:3
    for(const x of [l+.38,r-.38])for(let i=0;i<nPosts;i++){
      const z=n+.36+i/(nPosts-1)*(s-n-.72),side=p.style==='shore'?.19:.136
      g.solid('column',x-side,x+side,z-side,z+side,ground(x,z)-.18,base-board)
    }
  }
  for(const [side,mid,width] of p.door??[])g.approach(side,edge[side],mid,width,base)
  for(const side of ['north','south','west','east'] as const){
    const horiz=side==='north'||side==='south',near=side==='north'||side==='west'
    const lo=horiz?l:n+th,hi=horiz?r:s-th,e=edge[side]+(near?1:-1)*th*.5
    const openings=(p.door??[]).filter(([key])=>key===side).map(([,mid,w])=>[mid,w] as const)
    if(p.style==='shore'){
      // Three supports along each length and tiny lee cheeks, not a closed
      // block over the sea. The board joins the open west threshold.
      if(!horiz)continue
      for(const x of [l+.36,(l+r)*.5,r-.36])
        g.solid('column',x-.14,x+.14,e-.105,e+.105,base,ceil)
      const skew=near?(r-l)*.18:(r-l)*.26
      g.solid('sill',r-skew,r-.51,e-.108,e+.108,base,base+.82)
      continue
    }
    if(p.style==='minor'&&!p.door?.length){
      if(horiz)for(const x of [l+.32,r-.32])g.solid('column',x-.12,x+.12,e-.105,e+.105,base,ceil)
      continue
    }
    const count=!horiz&&p.style==='hall'?5:2
    const cuts=Array.from({length:count},(_,i)=>{
      const mid=lo+(hi-lo)*(i+1)/(count+1),w=count>2?3.18:1.66
      return [mid,w,p.style==='hall'?1.14:1.10,p.style==='hall'?2.78:2.38] as const
    }).filter(([mid,w])=>openings.every(([x,t])=>Math.abs(x-mid)>(w+t)*.5+.36))
    g.face(horiz?'x':'z',e,lo,hi,base,ceil,[...cuts,...openings].sort((a,b)=>a[0]-b[0]),'wall',th)
  }
  if(p.style==='hall'){
    g.solid('sill',l+.49,l+4.7,n+6.2,n+7.1,base,base+.69)
    g.solid('sill',l+.49,l+4.8,s-10.5,s-9.6,base,base+.65)
  }
  if(p.style==='shore'){
    const z=p.id.startsWith('northeast')?3.5:54.2
    g.doors.push({side:'west',entry:at(l-.66,z),inside:at(l+1.06,z),width:p.id.startsWith('northeast')?2.54:2.46})
  }
  const roof=g.solid('roof',l-.39,r+.42,n-.41,s+.36,ceil,cap)!
  return {id:p.id,style:p.style,finish:p.style==='hall'||p.style==='minor'?'salt-timber':'pale-coast',
    base,bounds:rect(l,r,n,s),roof,pitch:p.ridge,doors:g.doors,entry:g.doors[0]?.entry??at((l+r)*.5,(n+s)*.5),
    walls:g.walls,floors:g.floors,stairs:g.stairs}
}

function strip(id:string,zone:LakawiBoardwalk['zone'],from:Point,to:Point,width:number,start:number,end:number,rail=false){
  const dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz)
  const c=Math.cos(yaw),s=Math.sin(yaw),mid={x:(from.x+to.x)*.5,z:(from.z+to.z)*.5}
  const grade:LakawiStair={...mid,w:width,d:length,yaw,low:Math.min(start,end),high:Math.max(start,end),up:start<=end?'z':'-z'}
  const walls:LakawiBox[]=[],floors:LakawiBox[]=[],stairs:LakawiStair[]=[]
  const H=.19
  if(Math.abs(start-end)<1e-6)floors.push({...mid,w:width,d:length,yaw,y:start-H*.5,h:H,kind:'floor'})
  else stairs.push(grade)
  const at=(u:number,v:number):Point=>({x:mid.x+c*u+s*v,z:mid.z-s*u+c*v})
  const height=(v:number)=>start+(end-start)*(v/length+.5)
  const number=Math.max(1,Math.ceil(length/4.4))
  for(let i=0;i<number;i++){
    const v=(i+.5)/number*length-length*.5
    for(const u of [-width*.36,width*.36]){
      const p=at(u,v),lo=pointHeight(p)-.12,hi=height(v)-H
      if(hi>lo+.008)walls.push({...p,w:.14,d:.15,yaw,y:(lo+hi)*.5,h:hi-lo,kind:'column'})
    }
  }
  if(rail){
    // Shared short rails follow flat parts only; a landing stays open.
    for(const u of [-width*.5+.083,width*.5-.083]){
      const p=at(u,0)
      walls.push({...p,w:.16,d:length-.035,yaw,y:start+.365,h:.73,kind:'rail'})
    }
  }
  const bb=bounds([-1,1].flatMap(q=>[-1,1].map(j=>at(q*width*.5,j*length*.5))))
  return {id,zone,bounds:bb,from,to,entry:from,grade,walls,floors,stairs} satisfies LakawiBoardwalk
}

function buildSite():LakawiSite{
  const buildings=housePlans.map(house)
  const boardwalks:LakawiBoardwalk[]=[]
  function panSpine(south:boolean,u:number,stations:readonly number[],links:readonly {
    v:number;side:'east'|'west';end:number;width:number
  }[]){
    const zone=south?'south-pond':'north-pond',mainWidth=south?2.13:2.29
    type Node={point:Point;y:number}
    type Link={id:string;a:Node;b:Node;width:number;length:number}
    const node=(u:number,v:number):Node=>{
      const point=position(u,v,south)
      return {point,y:pointHeight(point)+.146}
    }
    const spine=stations.map(v=>node(u,v)),edges:Link[]=[]
    function connect(id:string,a:Node,b:Node,width:number){
      const dx=b.point.x-a.point.x,dz=b.point.z-a.point.z,length=Math.hypot(dx,dz),n=Math.ceil(length/.22)
      let high=-Infinity
      for(let i=0;i<=n;i++)for(const r of [-.5,-.25,0,.25,.5]){
        const off=r*width
        high=Math.max(high,pointHeight({x:a.point.x+dx*i/n+dz/length*off,z:a.point.z+dz*i/n-dx/length*off}))
      }
      a.y=Math.max(a.y,high+.134);b.y=Math.max(b.y,high+.134)
      edges.push({id,a,b,width,length})
    }
    for(let i=1;i<stations.length;i++)connect(zone+'-axis-'+i,spine[i-1],spine[i],mainWidth)
    // A fork starts at the spine edge, and may not dig into a higher rim
    // on either side. Bind its first node to the spine centre's level.
    const joints:[Node,Node][]=[]
    const tips:{head:Node;u:number;v:number;du:number;dv:number;width:number;id:string}[]=[
      {head:spine[0],u,v:stations[0],du:0,dv:-1,width:mainWidth,id:'axis-north'},
      {head:spine[spine.length-1],u,v:stations[stations.length-1],du:0,dv:1,width:mainWidth,id:'axis-south'},
    ]
    for(const {v,side,end,width} of links){
      const toward=side==='east'?1:-1,start=u+toward*mainWidth*.5
      const head=node(start,v),pieces=Math.ceil(Math.abs(end-start)/5.5)
      const spineNode=spine[stations.indexOf(v)]
      joints.push([spineNode,head])
      let a=head
      for(let i=1;i<=pieces;i++){
        const b=node(start+(end-start)*i/pieces,v)
        connect(zone+'-cross-'+v+'-'+side+'-'+i,a,b,width);a=b
      }
      tips.push({head:a,u:end,v,du:toward,dv:0,width,id:'cross-'+v+'-'+side})
    }
    // A common junction height and a conservative centreline grade both
    // constrain the same document. Raise local deck joints, never the land.
    for(let i=0;i<edges.length;i++){
      for(const [a,b] of joints)a.y=b.y=Math.max(a.y,b.y)
      for(const {a,b,length} of edges){
        a.y=Math.max(a.y,b.y-length*.215);b.y=Math.max(b.y,a.y-length*.215)
      }
    }
    for(const {id,a,b,width} of edges)boardwalks.push(strip(id,zone,a.point,b.point,width,a.y,b.y))
    for(const {head,u,v,du,dv,width,id} of tips){
      if(head.y-pointHeight(head.point)<.395)continue
      const side=width*.5,step=du<0?3.38:5.46
      let run=2.4,tail=position(u+du*run,v+dv*run,south),low=0
      for(;;){
        tail=position(u+du*run,v+dv*run,south)
        low=Math.max(...[-side,0,side].map(o=>pointHeight(position(u+du*run+dv*o,v+dv*run-du*o,south))))+.084
        if(run>=step-1e-8||Math.abs(head.y-low)<run*.245)break
        run=Math.min(step,run+.34)
      }
      boardwalks.push(strip(zone+'-'+id+'-foot',zone,head.point,tail,width,head.y,low))
    }
  }
  panSpine(false,-15.62,[-35,-29,-22,-17.96,-11,-3,4.1,11,20.96,27.75,34.9,39.6],[
    {v:-17.96,side:'east',end:13.8,width:2.16},
    {v:4.1,side:'west',end:-45.24,width:2.10},
    {v:20.96,side:'east',end:14.06,width:2.23},{v:20.96,side:'west',end:-44.1,width:2.15},
  ])
  panSpine(true,-1.83,[60.1,66.8,74.7,81.32,90.4,98.2,103],[
    {v:81.32,side:'east',end:15.09,width:2.16},{v:81.32,side:'west',end:-18.95,width:2.16},
  ])
  function coast(north:boolean){
    const z=north?3.5:54.2,head=at(north?52.8:31,z),hinge=at(north?58.35:37.48,z),cover=at(north?77.3:53.9,z)
    const zone=north?'north-shore':'south-shore',w=north?2.54:2.46,h=north?2.94:2.26
    const edge=Math.max(...[-.5,0,.5].map(t=>pointHeight({x:head.x,z:head.z+t*w})))+.028
    boardwalks.push(strip(zone+'-dry-neck',zone,head,hinge,w,edge,h))
    boardwalks.push(strip(zone+'-outer-deck',zone,hinge,cover,w,h,h,true))
  }
  coast(true);coast(false)

  const courts=[rect(-56.4,-40.6,2.1,17.6),rect(-69,-51.4,-7.5,3.7)]
  const paving=[...courts,rect(-75.5,-58.7,-9.7,5.1),rect(-73.5,-55.2,-26.9,-4.7),rect(-70.1,-55.0,-43.3,-25.2),
    rect(-54.6,-37.3,17.8,32.48),rect(-54.6,-50.1,20.7,34.7),rect(-46.9,-24.3,44.9,58.1)]
  const clearings=[...paving,...buildings.filter(b=>b.style!=='shore').map(b=>b.bounds),...exteriorLakawiPans,...boardwalks.map(b=>b.bounds)]
  const shoreView=at(38,57.2)
  const waypoints=[entry,...[[-38,19],[-41,11.9],[-46.43,11.81],[-48,17],[-48.33,27.7],[-64,27.7],[-63.6,51.5],[-51,57],[-38,56],[-34,40],[-34,25]].map(([x,z])=>at(x,z))]
  return {centre,bounds:exteriorLakawiArea,buildings,boardwalk:boardwalks[0],boardwalks,plots:exteriorLakawiPans,
    pans:exteriorLakawiPans,aprons:exteriorLakawiPanAprons,shoreView,courts,paving,clearings,waypoints,entry,
    walls:[...buildings.flatMap(b=>b.walls),...boardwalks.flatMap(b=>b.walls)],
    floors:[...buildings.flatMap(b=>b.floors),...boardwalks.flatMap(b=>b.floors)],
    stairs:[...buildings.flatMap(b=>b.stairs),...boardwalks.flatMap(b=>b.stairs)]}
}

let site:LakawiSite|undefined
export function exteriorLakawi():LakawiSite{return site??=buildSite()}
export function exteriorLakawiArrival(){
  return {...entry,yaw:Math.atan2(exteriorLakawiFocus.x-entry.x,entry.z-exteriorLakawiFocus.z)}
}
export function exteriorLakawiRoofHeight(b:CampHallBox,x:number,z:number){
  const home=exteriorLakawi().buildings.find(r=>r.roof===b)
  if(!home)return
  const {h,a,c}=home.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
