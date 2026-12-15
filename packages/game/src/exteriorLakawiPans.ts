import {exteriorAnchors} from './exteriorAnchors.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
export type LakawiPan=Bounds&Readonly<{
  id:string;group:'north'|'south';bed:number;film:number;round:number;feather:number
  center:Point;halfWidth:number;halfLength:number;outline:readonly Point[]
}>

const pin=exteriorAnchors('sanhok').find(a=>a.name==='Lakawi')!
const span=Math.hypot(36.133,66.406),ux=66.406/span,uz=36.133/span,vx=-uz,vz=ux
const midpoint={x:pin.east-4.7065,z:pin.south-24.642}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}
const from=(u:number,v:number,dx=0,dz=0):Point=>({
  x:midpoint.x+ux*u+vx*v+dx,z:midpoint.z+uz*u+vz*v+dz,
})
export const exteriorLakawiPanFrame={...midpoint,ux,uz,vx,vz,yaw:Math.atan2(vx,vz),toWorld:from} as const

type Cell=readonly [
  id:string,group:LakawiPan['group'],u0:number,u1:number,v0:number,v1:number,
  bed:number,depth:number,corners:number
]
// Rounded, staggered pans, not a traced or imported layout. The western
// short row and separate rounded south lobe interrupt the narrow north row.
const cells:readonly Cell[]=[
  ['north-outer','north',-10.5,10.0,-38,-19.4,10.47,.083,3.12],
  ['north-spine-a','north',-11.6,10,-16.5,0,9.89,.073,1.18],
  ['north-spine-b','north',-11.3,10.2,3.2,19,10.13,.107,1.37],
  ['north-tip','north',-10.7,9.3,22,35.2,10.20,.094,2.82],
  ['north-west-high','north',-38.7,-19.6,-14.85,2.2,11.29,.061,2.71],
  ['north-west-wide','north',-41.2,-19.5,5.3,19.7,11.67,.093,1.79],
  ['north-west-tip','north',-37,-19.5,22.9,31.2,10.72,.116,2.03],
  ['south-high','south',-18,-4,63,79,6.36,.076,2.83],
  ['south-east-bend','south',.2,12.6,61,78,6.52,.086,3.27],
  ['south-west','south',-16,-4,85.2,99.6,6.37,.106,2.26],
  ['south-low','south',.3,14,84,98,6.29,.098,3.38],
]

function buildCell([id,group,u0,u1,v0,v1,bed,depth,round]:Cell):LakawiPan{
  const dx=group==='south'?5.25:0,dz=group==='south'?6.25:0
  const a=(u1+u0)*.5,b=(v1+v0)*.5,hw=(u1-u0)*.5,hd=(v1-v0)*.5
  const center=from(a,b,dx,dz),poly:Point[]=[]
  for(let corner=0;corner<4;corner++){
    const r=(corner+1)*Math.PI/2,u=(hw-round)*Math.sign(Math.cos(r-.2)),v=(hd-round)*Math.sign(Math.sin(r-.2))
    for(let j=0;j<=6;j++){
      const f=(corner+j/6)*Math.PI/2
      poly.push(from(a+u+round*Math.cos(f),b+v+round*Math.sin(f),dx,dz))
    }
  }
  const w=2*(hw*ux+hd*uz),d=2*(hw*uz+hd*ux)
  return {id,group,x:center.x,z:center.z,w,d,center,halfWidth:hw,halfLength:hd,round,feather:1.37,bed,film:bed+depth,outline:poly}
}
export const exteriorLakawiPans=Object.freeze(cells.map(buildCell))
export function exteriorLakawiPanDistance(pan:LakawiPan,x:number,z:number){
  const dx=x-pan.x,dz=z-pan.z
  const a=Math.abs(dx*ux+dz*uz)-pan.halfWidth+pan.round,b=Math.abs(dx*vx+dz*vz)-pan.halfLength+pan.round
  return Math.min(Math.max(a,b),0)+Math.hypot(Math.max(a,0),Math.max(b,0))-pan.round
}

// Profile is applied in the exploration-only terrain query. A thin authored
// film is visual, not a swimming volume or a global sea-level change.
export function exteriorLakawiPanGrade(x:number,z:number,nativeY:number){
  if(x<pin.east-72||x>pin.east+28||z<pin.south-70||z>pin.south+81)return nativeY
  let phase=0,weight=0,grade=0
  for(const p of exteriorLakawiPans){
    if(Math.abs(x-p.x)>p.w*.5+p.feather||Math.abs(z-p.z)>p.d*.5+p.feather)continue
    const d=exteriorLakawiPanDistance(p,x,z)
    if(d>=p.feather)continue
    if(d<=0)return p.bed
    const crest=smooth(d/.43),verge=1-smooth((d-.43)/(p.feather-.43))
    const y=p.bed+(p.film-p.bed+.10)*crest
    weight+=verge;grade+=verge*y;phase=Math.max(phase,verge)
  }
  return weight?nativeY+(grade/weight-nativeY)*phase:nativeY
}

type Apron=Readonly<{id:'north-silt'|'south-silt'|'slanted-break';outline:readonly Point[]}>
const last=(points:readonly (readonly [number,number])[],south=false)=>points.map(([u,v])=>from(u,v,south?5.25:0,south?6.25:0))
/** Continuous pale clay around the beds is wider than the water itself. */
export const exteriorLakawiPanAprons:readonly Apron[]=[
  {id:'north-silt',outline:last([[-13,-44],[8,-44],[16,-34],[17,-19],[16,20],[13,31],[4,42],
    [-11,44],[-28,39],[-41,31],[-47,18],[-46,-1],[-41,-15],[-24,-21],[-18,-34]])},
  {id:'south-silt',outline:last([[-24,63],[-15,54],[6,54],[18,60],[21,72],[20,88],[14,103],
    [3,109],[-11,108],[-25,98],[-28,84],[-27,71]],true)},
  {id:'slanted-break',outline:last([[-37,37],[-22,40],[-2,42],[14,44],[18,48],[10,56],[-11,54],[-28,48]])},
]
