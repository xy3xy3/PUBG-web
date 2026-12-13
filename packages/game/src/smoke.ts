import {type Area,type State,type Vec} from './types.js'

export type SmokeGap=Vec & {radius:number;clearUntil:number;expires:number;source?:string}
export const SMOKE_SECONDS=40
export const SMOKE_RADIUS=7
const MAX_GAPS=8
const distance=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

// Reflect the current filled region, not a new Smoke Grenade life.
export function smokeGapRadius(g:SmokeGap,time:number){
  return time<=g.clearUntil?g.radius:g.radius*Math.sqrt(Math.max(0,(g.expires-time)/(g.expires-g.clearUntil)))
}
export function smokeClearedAt(area:Area,at:Vec,time:number){
  return area.gaps?.some(g=>distance(g,at)<smokeGapRadius(g,time))??false
}
function mark(area:Area,at:Vec,time:number,radius:number,source?:string){
  const gaps=(area.gaps??[]).filter(v=>v.expires>time)
  const gap:SmokeGap={x:at.x,y:at.y,z:at.z,radius,clearUntil:time+1.25,expires:time+4,...(source?{source}:{})}
  // Debounce tightly spaced samples from the same car. Add a new pocket
  // after the car travels about half the previous cavity.
  if(source){
    const old=gaps.findLast(g=>g.source===source)
    if(old&&distance(gap,old)<radius*.5)return
  }
  area.gaps=[...gaps.slice(-(MAX_GAPS-1)),gap]
}
export function disperseSmokeFromBlast(s:State,at:Vec){
  for(const a of s.areas)
    if(a.kind==='smoke'&&a.time>0&&distance(a,at)<a.radius)
      mark(a,{...at,y:at.y+1.4},s.time,4.2)
}
export function disperseSmokeFromVehicle(s:State,from:Vec,to:Vec,speed:number,id:string){
  if(speed<5||distance(from,to)<.12)return
  const at={x:(from.x+to.x)/2,y:(from.y+to.y)/2+1.25,z:(from.z+to.z)/2}
  const radius=Math.min(4.1,2+speed*.065)
  for(const a of s.areas)
    if(a.kind==='smoke'&&a.time>0&&distance({...a,y:a.y+1.4},at)<a.radius+radius*.6)
      mark(a,at,s.time,radius,id)
}
export function expireSmokeGaps(area:Area,time:number){
  if(!area.gaps?.some(g=>g.expires<=time))return
  const active=area.gaps.filter(g=>g.expires>time)
  if(active.length)area.gaps=active
  else delete area.gaps
}

// First opaque portion on the actual line, shared by bot vision and pings.
// Preserve the original sphere test for ordinary, unaffected smoke.
export function smokeHorizon(s:State,from:Vec,to:Vec){
  const d=distance(from,to)
  if(d<1e-8)return d
  const dx=(to.x-from.x)/d,dy=(to.y-from.y)/d,dz=(to.z-from.z)/d
  const interval=(v:Vec,radius:number)=>{
    const x=v.x-from.x,y=v.y-from.y,z=v.z-from.z
    const mid=x*dx+y*dy+z*dz
    const sq=radius*radius-(x*x+y*y+z*z-mid*mid)
    if(sq<=0)return
    const half=Math.sqrt(sq)
    return [mid-half,mid+half] as const
  }
  let visible=d
  for(const a of s.areas){
    if(a.kind!=='smoke'||a.time<=0||a.radius<=0)continue
    const bounds=interval({...a,y:a.y+1.8},a.radius)
    if(!bounds)continue
    const start=Math.max(0,bounds[0]),end=Math.min(visible,bounds[1])
    if(start>=end)continue
    if(!a.gaps?.length){visible=start;continue}
    const holes=a.gaps.map(g=>interval(g,smokeGapRadius(g,s.time))).filter(i=>i!==undefined)
    holes.sort((x,y)=>x[0]-y[0])
    let covered=start
    for(const [lo,hi] of holes){
      if(lo>covered+1e-7)break
      covered=Math.max(covered,hi)
      if(covered>=end)break
    }
    if(covered<end)visible=covered
  }
  return visible
}
