import {exteriorAnchors} from './exteriorAnchors.js'
import type {ExteriorRoad} from './exteriorInfrastructure.js'

type Point=Readonly<{x:number;z:number}>
type Height=(x:number,z:number)=>number
type Trace=Readonly<{a:Point;b:Point;from:number;length:number;inverse:number;start:number;end:number;total:number;half:number}>
type Collar=Readonly<{a:Point;dx:number;dz:number;inverse:number}>
const marker=exteriorAnchors('sanhok').find(p=>p.name==='Paradise Resort')!
const point=(x:number,z:number):Point=>({x:marker.east+x,z:marker.south+z})
const min=point(-132,-154),max=point(147,134)
export const exteriorParadiseRoadArea={x:(min.x+max.x)*.5,z:(min.z+max.z)*.5,w:max.x-min.x,d:max.z-min.z}
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const lerp=(a:Point,b:Point,t:number):Point=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const verge=11,cell=24,key=(a:number,b:number)=>Math.floor(a/cell)+256*Math.floor(b/cell)
const memo=new WeakMap<readonly ExteriorRoad[],Readonly<{replace:ReadonlyMap<string,ExteriorRoad>;local:readonly ExteriorRoad[];grid:Map<number,Trace[]>;fixed:readonly Collar[]}>>()
const activeMemo=new WeakMap<readonly ExteriorRoad[],readonly ExteriorRoad[]>()

/** Keep dry endpoints identical to the original network; only the few bends
 * inside the site are rounded. Passing the original endpoints around avoids
 * near-miss graph nodes at bridge joints. */
function rounded(nodes:readonly Point[]){
  const out:Point[]=[nodes[0]]
  for(let i=1;i<nodes.length-1;i++){
    const before=nodes[i-1],corner=nodes[i],after=nodes[i+1]
    const ab=length(before,corner),bc=length(corner,after)
    const turn=Math.min(5.8,ab*.30,bc*.30)
    const a=lerp(corner,before,turn/ab),b=lerp(corner,after,turn/bc)
    out.push(a)
    for(let j=1;j<=4;j++){const t=j/4;out.push(lerp(lerp(a,corner,t),lerp(corner,b,t),t))}
  }
  out.push(nodes.at(-1)!)
  return out
}

/** Compute a short piecewise-linear profile without running the global
 * road graph's grade solver again. The upper and lower Lipschitz envelopes
 * and the two pinned endpoint cones all have the same longitudinal limit. */
function localGrade(road:ExteriorRoad,native:Height,limit:number){
  const track:{p:Point;along:number;y:number}[]=[]
  let total=0
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],d=length(a,b),steps=Math.ceil(d/1.5)
    if(d<1e-6)continue
    for(let k=track.length?1:0;k<=steps;k++){
      const t=k/steps,p=lerp(a,b,t)
      track.push({p,along:total+d*t,y:native(p.x,p.z)})
    }
    total+=d
  }
  const lower=track.map(p=>p.y),upper=[...lower],last=track.length-1
  for(let i=1;i<=last;i++){
    const h=limit*(track[i].along-track[i-1].along)
    lower[i]=Math.min(lower[i],lower[i-1]+h)
    upper[i]=Math.max(upper[i],upper[i-1]-h)
  }
  for(let i=last-1;i>=0;i--){
    const h=limit*(track[i+1].along-track[i].along)
    lower[i]=Math.min(lower[i],lower[i+1]+h)
    upper[i]=Math.max(upper[i],upper[i+1]-h)
  }
  const y=track.map(({along},i)=>{
    const lf=limit*along,rt=limit*(total-along),a=track[0].y,b=track[last].y
    const lo=Math.max(a-lf,b-rt),hi=Math.min(a+lf,b+rt)
    return Math.min(hi,Math.max(lo,(lower[i]+upper[i])*.5))
  })
  const pieces:Trace[]=[]
  for(let i=1;i<=last;i++){
    const a=track[i-1],b=track[i],d=length(a.p,b.p)
    pieces.push({a:a.p,b:b.p,from:a.along,length:d,inverse:1/(d*d),start:y[i-1],end:y[i],total,half:road.width*.5})
  }
  return pieces
}


function plan(base:readonly ExteriorRoad[],native:Height){
  const old=memo.get(base)
  if(old)return old
  const trunk=base.find(r=>r.id==='sanhok-route-4')!,branch=base.find(r=>r.id==='sanhok-route-6')!
  const [left,fork,right]=trunk.points
  const w=lerp(left,fork,(point(-112,0).x-left.x)/(fork.x-left.x))
  const e=lerp(fork,right,(point(113,0).x-fork.x)/(right.x-fork.x))
  const s=lerp(branch.points[0],branch.points[1],(point(0,117).z-branch.points[0].z)/(branch.points[1].z-branch.points[0].z))
  // Choose the existing dry north shoulder rather than cutting the east
  // hillside or placing a carriageway through the terrace and buildings.
  const north:ExteriorRoad={id:trunk.id,width:trunk.width,points:rounded([w,
    point(-112,10),point(-113,-9),point(-114,-30),point(-110,-54),point(-108,-73),
    point(-103,-93),point(-94,-110),point(-76,-122),point(-50,-127),point(-20,-130),
    point(15,-136),point(48,-135),point(80,-134),point(108,-126),point(122,-114),
    point(125,-93),point(126,-70),point(123,-49),e])}
  const south:ExteriorRoad={id:branch.id,width:branch.width,points:rounded([w,
    point(-105,47),point(-102,64),point(-101,83),point(-98,96),point(-91,103),point(-74,104),
    point(-54,106),point(-42,108),point(-34,111),s])}
  const replace=new Map([
    [trunk.id,{...trunk,points:[left,...north.points,...trunk.points.slice(2)]}],
    [branch.id,{...branch,points:[...south.points,...branch.points.slice(1)]}],
  ])
  const local:readonly ExteriorRoad[]=[north,south],grid=new Map<number,Trace[]>()
  for(const road of local)for(const f of localGrade(road,native,.104)){
    const d=f.half+verge
    for(let u=Math.floor((Math.min(f.a.x,f.b.x)-d)/cell);u<=Math.floor((Math.max(f.a.x,f.b.x)+d)/cell);u++)
      for(let v=Math.floor((Math.min(f.a.z,f.b.z)-d)/cell);v<=Math.floor((Math.max(f.a.z,f.b.z)+d)/cell);v++){
        const id=u+v*256,q=grid.get(id)
        if(q)q.push(f);else grid.set(id,[f])
      }
  }
  const fixed:Collar[]=[[left,w],[e,right],[s,branch.points[1]]]
    .map(([a,b])=>{const dx=b.x-a.x,dz=b.z-a.z;return {a,dx,dz,inverse:1/(dx*dx+dz*dz)}})
  const value={replace,local,grid,fixed}
  memo.set(base,value)
  return value
}

export const exteriorParadiseRoadSections=(base:readonly ExteriorRoad[],native:Height)=>plan(base,native).local
export function exteriorParadiseActiveRoads(
  base:readonly ExteriorRoad[],earlier:readonly ExteriorRoad[],native:Height){
  let active=activeMemo.get(earlier)
  if(!active){
    const {replace}=plan(base,native)
    active=earlier.map(r=>replace.get(r.id)??r)
    activeMemo.set(earlier,active)
  }
  return active
}

/** Positive dry land only. Keep the outer road traces and sea mask frozen.
 * Atlas and chart both use the same active road centre lines above. */
export function exteriorParadiseRoadGrade(x:number,z:number,y:number,base:readonly ExteriorRoad[],native:Height){
  if(y<=0||x<min.x||x>max.x||z<min.z||z>max.z)return y
  const {grid,fixed}=plan(base,native),rows=grid.get(key(x,z))
  if(!rows)return y
  let d=Infinity,near:Trace|undefined,t=0
  for(const f of rows){
    const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,u=x-f.a.x,v=z-f.a.z
    const a=clamp((u*dx+v*dz)*f.inverse),ox=u-a*dx,oz=v-a*dz,d2=ox*ox+oz*oz
    if(d2<d){near=f;d=d2;t=a}
  }
  if(!near)return y
  const along=near.from+t*near.length
  const lateral=1-smooth((Math.sqrt(d)-near.half)/verge)
  const longitudinal=smooth(Math.min(along,near.total-along)/21)
  let seam=1
  for(const f of fixed){
    const u=x-f.a.x,v=z-f.a.z,t=clamp((u*f.dx+v*f.dz)*f.inverse)
    seam=Math.min(seam,smooth((Math.hypot(u-t*f.dx,v-t*f.dz)-5)/3.5))
  }
  return y+(mix(near.start,near.end,t)-y)*lateral*longitudinal*seam
}
