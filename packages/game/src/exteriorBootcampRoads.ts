import {exteriorAnchors} from './exteriorAnchors.js'
import type {ExteriorRoad} from './exteriorInfrastructure.js'

type Point=Readonly<{x:number;z:number}>
type Height=(x:number,z:number)=>number
type Trace=Readonly<{a:Point;b:Point;from:number;length:number;inverse:number;start:number;end:number;total:number;half:number}>
type Collar=Readonly<{a:Point;dx:number;dz:number;inverse:number;half:number}>
const pin=exteriorAnchors('sanhok').find(p=>p.name==='Bootcamp')!
const point=(x:number,z:number):Point=>({x:pin.east+x,z:pin.south+z})
const min=point(-158,-193),max=point(129,207)
export const exteriorBootcampRoadArea={x:(min.x+max.x)*.5,z:(min.z+max.z)*.5,w:max.x-min.x,d:max.z-min.z}
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const lerp=(a:Point,b:Point,t:number):Point=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const verge=11,cell=24,key=(a:number,b:number)=>Math.floor(a/cell)+256*Math.floor(b/cell)
const memo=new WeakMap<readonly ExteriorRoad[],Readonly<{roads:readonly ExteriorRoad[];local:readonly ExteriorRoad[];grid:Map<number,Trace[]>;fixed:readonly Collar[]}>>()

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

function network(base:readonly ExteriorRoad[],native:Height){
  const old=memo.get(base)
  if(old)return old
  const by=(id:string)=>base.find(r=>r.id===id)!
  const trunk=by('sanhok-route-3'),cross=by('sanhok-route-16'),north=by('sanhok-route-18'),land=by('sanhok-span-4-out')
  const p=trunk.points[4],n=trunk.points[5],g=north.points[4],j=point(69,-88)
  const w=lerp(land.points[0],land.points[1],(point(-136,0).x-land.points[0].x)/(land.points[1].x-land.points[0].x))
  const s=lerp(trunk.points[7],trunk.points[8],(point(0,190).z-trunk.points[7].z)/(trunk.points[8].z-trunk.points[7].z))
  const a:ExteriorRoad={id:'sanhok-bootcamp-west-north',width:9,
    points:rounded([w,point(-137,-21),point(-137,-41),point(-135,-60),point(-129,-75),point(-114,-81),point(-95,-85),g])}
  const b:ExteriorRoad={...cross,points:rounded([w,point(-140,17),point(-142,40),point(-140,65),
    point(-142,93),point(-137,123),point(-132,149),point(-124,170),s])}
  const northeast:ExteriorRoad={id:'sanhok-bootcamp-north-approach',width:9,
    points:rounded([p,point(56,-170),point(69.5,-160),point(75,-148),point(76,-128),point(77,-109),
      point(75,-100),point(73,-94),j])}
  const junction:ExteriorRoad={id:'sanhok-bootcamp-north-junction',width:9,
    points:rounded([j,point(54,-89.5),point(40,-90.1),point(28,-90.6),n])}
  const e:ExteriorRoad={id:'sanhok-bootcamp-east-path',width:6,
    points:rounded([j,point(85,-78.5),point(99,-74.3),
      point(111.5,-72),point(111.3,-48),point(111.4,-23),point(111.2,4),point(111.5,32),point(111.5,61),
      point(111.2,89),point(111.4,112),point(109.6,123),point(99,131)])}
  const local:readonly ExteriorRoad[]=[a,b,northeast,junction,e]
  const roads=base.flatMap(r=>
    r===trunk?[{...trunk,points:trunk.points.slice(0,5)},northeast,junction,
      {...trunk,id:'sanhok-route-3-south',points:[s,...trunk.points.slice(8)]}]:
    r===cross?[b]:r===north?[a,{...north,points:north.points.slice(4)}]:
    r===land?[{...land,points:[land.points[0],w]}]:[r])
  roads.push(e)
  const grid=new Map<number,Trace[]>()
  for(const road of local)for(const f of localGrade(road,native,road===e ? .148 : .104)){
    const d=f.half+verge
    for(let u=Math.floor((Math.min(f.a.x,f.b.x)-d)/cell);u<=Math.floor((Math.max(f.a.x,f.b.x)+d)/cell);u++)
      for(let v=Math.floor((Math.min(f.a.z,f.b.z)-d)/cell);v<=Math.floor((Math.max(f.a.z,f.b.z)+d)/cell);v++){
        const k=u+v*256,q=grid.get(k)
        if(q)q.push(f);else grid.set(k,[f])
      }
  }
  const fixed:Collar[]=[[land.points[0],w],[g,north.points[5]],[north.points[6],n],
    [trunk.points[3],p],[s,trunk.points[8]]]
    .map(([a,b])=>{const dx=b.x-a.x,dz=b.z-a.z;return {a,dx,dz,inverse:1/(dx*dx+dz*dz),half:5}})
  const value={roads,local,grid,fixed}
  memo.set(base,value)
  return value
}

export const exteriorBootcampActiveRoads=(base:readonly ExteriorRoad[],native:Height)=>network(base,native).roads
export const exteriorBootcampRoadSections=(base:readonly ExteriorRoad[],native:Height)=>network(base,native).local

/** A feather on positive land only. Every remote height returns the
 * original sample without touching the local graph or sea mask. */
export function exteriorBootcampRoadGrade(x:number,z:number,y:number,base:readonly ExteriorRoad[],native:Height){
  if(y<=0||x<min.x||x>max.x||z<min.z||z>max.z)return y
  const {grid,fixed}=network(base,native),rows=grid.get(key(x,z))
  if(!rows)return y
  let d=Infinity,near:Trace|undefined,t=0,raw=0
  for(const f of rows){
    const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,u=x-f.a.x,v=z-f.a.z
    const projection=(u*dx+v*dz)*f.inverse,a=clamp(projection),dx2=u-a*dx,dz2=v-a*dz,d2=dx2*dx2+dz2*dz2
    if(d2<d){near=f;d=d2;t=a;raw=projection}
  }
  if(!near)return y
  const along=near.from+t*near.length,edge=Math.sqrt(d)-near.half
  const lateral=1-smooth(edge/verge)
  // Endpoints join the existing contour exactly; taper the shoulders out
  // rather than extending grading into an older road or the far hillside.
  let longitudinal=smooth(Math.min(along,near.total-along)/21)
  // Keep the slender eastern lane's physical centreline at the planned
  // slope even near its lookout. Only the shoulders fade out early;
  // beyond the surveyed end an elliptical cap blends back to the hill.
  if(near.half===3&&near.total-along<33){
    const extended=near.from+raw*near.length
    const beyond=Math.max(0,-extended,extended-near.total)
    const axis=1-smooth((Math.sqrt(d)-near.half*.56)/(near.half*.44))
    const tip=smooth((33-(near.total-along))/10)
    longitudinal=Math.max(longitudinal,tip*axis*(1-smooth(beyond/3.5)))
  }
  let seam=1
  for(const f of fixed){
    const u=x-f.a.x,v=z-f.a.z,t=clamp((u*f.dx+v*f.dz)*f.inverse)
    seam=Math.min(seam,smooth((Math.hypot(u-t*f.dx,v-t*f.dz)-f.half)/3.5))
  }
  return y+(mix(near.start,near.end,t)-y)*lateral*longitudinal*seam
}
