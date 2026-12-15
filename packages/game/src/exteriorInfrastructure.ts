import {exteriorBlueprint,exteriorHighways,exteriorMetres,type OverviewPoint} from './exteriorBlueprint.js'

export type ExteriorMap=keyof typeof exteriorBlueprint
type Point=Readonly<{x:number;z:number}>
type Height=(x:number,z:number)=>number
export type ExteriorRoad=Readonly<{id:string;width:number;points:readonly Point[]}>
export type ExteriorBridge=Readonly<{
  id:string;x:number;z:number;y:number;width:number;length:number
  // Unit vector along the deck, from the first approach to the second.
  dx:number;dz:number;axis:'x'|'z';lift?:number
}>

const {abs,min,max,hypot,floor,ceil,sqrt}=Math
const smooth=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)

// Along is signed metres from the midpoint. Collision and the renderer
// share the profile, with zero gradient where it meets the fixed abutment.
export function exteriorBridgeHeight(bridge:ExteriorBridge,along:number){
  if(!bridge.lift||abs(along)>=bridge.length/2)return bridge.y
  return bridge.y+bridge.lift*Math.cos(along*Math.PI/bridge.length)**2
}
const block=64
const key=(ix:number,iz:number)=>ix+iz*256
const cell=(x:number,z:number)=>key(floor(x/block),floor(z/block))

type Station={x:number;z:number;h:number;minimum:number;verge:number}
type Line={a:Station;b:Station;dx:number;dz:number;inv:number;half:number}
type Link={a:Station;b:Station;limit:number}
function distance2(line:Line,x:number,z:number){
  const u=x-line.a.x,v=z-line.a.z
  const t=max(0,min(1,(line.dx*u+line.dz*v)*line.inv))
  return (u-line.dx*t)**2+(v-line.dz*t)**2
}

function span(map:ExteriorMap,index:number,a:Point,b:Point,width:number,bed:Height,lift?:number) {
  const length=hypot(b.x-a.x,b.z-a.z)
  const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
  const along=(s:number)=>({x:a.x+dx*s,z:a.z+dz*s})
  // The authored line includes dry roads on both banks. Keep only the
  // water and short abutments elevated. Survey the full deck, not just the
  // centre, so a slant crossing cannot leave a corner hanging over water.
  const shoulder=width/2+4
  let start=length,end=0
  for(let s=0;s<=length;s++){
    const x=a.x+dx*s,z=a.z+dz*s
    for(const t of [-shoulder,0,shoulder])if(bed(x-dz*t,z+dx*t)<.75){
      start=min(start,s)
      end=s
      break
    }
  }
  if(end<=start)throw new RangeError('Exterior span misses its channel: '+map+' '+index)
  start=max(0,start-19)
  end=min(length,end+19)
  const y=map==='sanhok'?6:index<exteriorBlueprint[map].crossings.length?11:8
  const bridge:ExteriorBridge={
    ...along((start+end)/2),id:map+(lift===undefined?'-span-':'-walk-')+index,y,width,length:end-start,
    ...(lift===undefined?{}:{lift}),
    dx,dz,axis:abs(dx)>abs(dz)?'x':'z',
  }
  return {bridge,left:along(start),right:along(end)}
}

/** One deterministic metric network per island. Geometry, grading and
 * collision all use the same stations, including the angled approaches.
 * Building it never asks for graded terrain; the raw bed is immutable. */
export function buildExteriorNetwork(map:ExteriorMap,bed:Height) {
  const model=exteriorBlueprint[map],width=map==='br'?11:9
  const bridges:ExteriorBridge[]=[]
  const roads:ExteriorRoad[]=exteriorHighways[map].map((path,n)=>({
    id:map+'-route-'+n,width,points:path.map(p=>exteriorMetres(map,p)),
  }))
  const anchors:{point:Point;y:number}[]=[]
  const addSpan=(index:number,[from,to]:readonly [OverviewPoint,OverviewPoint],deckWidth:number,lift?:number)=>{
    const a=exteriorMetres(map,from),b=exteriorMetres(map,to)
    const {bridge,left,right}=span(map,index,a,b,deckWidth,bed,lift)
    bridges.push(bridge)
    anchors.push({point:left,y:bridge.y},{point:right,y:bridge.y})
    if(hypot(left.x-a.x,left.z-a.z)>.01)roads.push({id:bridge.id+'-in',width,points:[a,left]})
    if(hypot(right.x-b.x,right.z-b.z)>.01)roads.push({id:bridge.id+'-out',width,points:[right,b]})
  }
  for(const [index,ends] of [...model.crossings,...(model.riverCrossings??[])].entries())
    addSpan(index,ends,width)
  for(const [index,{ends,width:deckWidth,lift}] of (model.footCrossings??[]).entries())
    addSpan(index,ends,deckWidth,lift)
  // Include neighbouring branches in the same grade envelope. Simply
  // smoothing each road independently produces steps at forks and bends.
  const cells=new Map<number,Station[]>(),links:Link[]=[]
  const pieces:Line[]=[],lines=new Map<number,Line[]>()
  const maxSlope=.113,reach=64
  function station(x:number,z:number,pin?:number){
    const ix=floor(x/block),iz=floor(z/block)
    const node={x,z,h:pin??max(1,bed(x,z)),minimum:pin??0,verge:0}
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
      const group=cells.get(key(i,j))
      if(!group)continue
      for(const near of group){
        const d2=(x-near.x)**2+(z-near.z)**2
        if(d2<36*36)links.push({a:node,b:near,limit:maxSlope*sqrt(d2)})
      }
    }
    let group=cells.get(key(ix,iz))
    if(!group)cells.set(key(ix,iz),group=[])
    group.push(node)
    return node
  }
  for(const {point,y} of anchors)station(point.x,point.z,y)
  for(const road of roads){
    const path=road.points
    let prev=station(path[0].x,path[0].z)
    for(let n=1;n<path.length;n++){
      const p=path[n-1],q=path[n]
      const count=ceil(hypot(q.x-p.x,q.z-p.z)/10)
      for(let i=1;i<=count;i++){
        const next=station(p.x+(q.x-p.x)*i/count,p.z+(q.z-p.z)*i/count)
        const dx=next.x-prev.x,dz=next.z-prev.z
        pieces.push({a:prev,b:next,dx,dz,inv:1/(dx*dx+dz*dz),half:road.width/2})
        prev=next
      }
    }
  }
  // A bounded cut from the valleys and a fill from each fixed bridge
  // propagate through the graph. Crossing junctions agree whichever way
  // the neighbouring road was authored. Nothing is deposited in a river.
  for(let n=0;n<128;n++){
    let changed=false
    for(const {a,b,limit} of links){
      if(a.h>b.h+limit){a.h=b.h+limit;changed=true}
      else if(b.h>a.h+limit){b.h=a.h+limit;changed=true}
      if(a.minimum<b.minimum-limit){a.minimum=b.minimum-limit;changed=true}
      else if(b.minimum<a.minimum-limit){b.minimum=a.minimum-limit;changed=true}
    }
    if(!changed)break
  }
  // A deep cutting needs a wider side slope than a gravel shoulder.
  // Precompute its radius once, not as a function of the query elevation:
  // a height-dependent width can fold the surface back on itself.
  for(const group of cells.values())for(const n of group){
    n.h=max(n.minimum,n.h)
    n.verge=min(188,23+abs(n.h-bed(n.x,n.z))*1.85)
  }
  for(const line of pieces){
    const {a,b,half}=line
    const r=max(reach,half+max(a.verge,b.verge))
    for(let u=floor((min(a.x,b.x)-r)/block);u<=floor((max(a.x,b.x)+r)/block);u++){
      for(let v=floor((min(a.z,b.z)-r)/block);v<=floor((max(a.z,b.z)+r)/block);v++){
        let set=lines.get(key(u,v))
        if(!set)lines.set(key(u,v),set=[])
        set.push(line)
      }
    }
  }

  function deck(x:number,z:number){
    for(const b of bridges){
      const u=x-b.x,v=z-b.z
      const along=u*b.dx+v*b.dz
      if(abs(along)<=b.length/2+1e-7&&abs(u*b.dz-v*b.dx)<=b.width/2+1e-7)return exteriorBridgeHeight(b,along)
    }
    return undefined
  }
  function roadDistance(x:number,z:number){
    const nearby=lines.get(cell(x,z))
    let best=Infinity
    if(nearby)for(const line of nearby)best=min(best,distance2(line,x,z))
    for(const b of bridges){
      const u=x-b.x,v=z-b.z
      const side=u*b.dz-v*b.dx,along=max(0,abs(u*b.dx+v*b.dz)-b.length/2)
      best=min(best,along*along+side*side)
    }
    return best<=reach*reach?sqrt(best):Infinity
  }
  function height(x:number,z:number){
    const base=bed(x,z)
    if(base<=0)return base
    const nearby=lines.get(cell(x,z))
    if(!nearby)return base
    let weights=0,levels=0,blend=0
    for(const line of nearby){
      const u=x-line.a.x,v=z-line.a.z
      const t=max(0,min(1,(line.dx*u+line.dz*v)*line.inv))
      const d2=(u-line.dx*t)**2+(v-line.dz*t)**2
      const margin=line.a.verge+t*(line.b.verge-line.a.verge)
      if(d2>=(line.half+margin)**2)continue
      const w=smooth(1+(line.half-sqrt(d2))/margin)
      // Preserve the crossfall at an abutment by attenuating stations
      // further down the ramp. Otherwise the shoulders dip at a flat deck.
      const level=line.a.h+t*(line.b.h-line.a.h)
      const d=.01+d2,importance=w/(d*d*d)
      weights+=importance
      levels+=importance*level
      blend=max(blend,w)
    }
    // Raw shores rise about 0.17 m per metre inland. Feather a raised bed
    // through the first ~18 m of dry bank, ending before the 19 m abutment
    // setback. A short fringe here turns bridge shoulders into cliffs and
    // lets the 3.125 m render triangles cut through eye level at the shore.
    return weights?base+(levels/weights-base)*blend*smooth(base/3):base
  }
  return {roads,bridges,deck,roadDistance,height}
}
