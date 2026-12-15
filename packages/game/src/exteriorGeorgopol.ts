import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Platform=Bounds&Readonly<{level:number}>
type Container=Platform&Readonly<{
  id:string;height:number;finish:'brick-red'|'oxide-blue'|'sand'|'olive';open:'south'|null
}>
type Kind=CampHallBox['kind']
type Opening=readonly [mid:number,width:number,sill?:number,head?:number]
export type GeoCargo=CampHall&Readonly<{
  centre:Point;bounds:Bounds;base:number;apron:Platform;yard:Platform;
  warehouse:Platform&Readonly<{head:number}>;containers:readonly Container[];
  paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

// Keep the original survey label in the channel. The first playable
// building is on the south bank. No displacement of the island, river,
// bridge abutments or northern planning area is necessary.
const marker=exteriorAnchors('br').find(a=>a.name==='Georgopol')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:x+centre.x,z:z+centre.z})
export const exteriorGeorgopolArea:Bounds={...at(51,99),w:90,d:58}

function buildCargo():GeoCargo{
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  const base=11.56,apron=9.62,yard=11.03,cap=17.45
  const box=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
  const ground=(i:number,j:number)=>{const p=at(i,j);return exteriorHeight('br',p.x,p.z)}
  function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
    if(r<=l||s<=n||hi<=lo)return
    const g=kind==='foundation'||kind==='floor'||kind==='roof'?floors:walls
    g.push({kind,...box(l,r,n,s),y:(lo+hi)/2,h:hi-lo})
  }
  function stairsUp(l:number,r:number,n:number,s:number,lo:number,hi:number,up:CampHallStair['up']){
    stairs.push({...box(l,r,n,s),low:lo,high:hi,up})
  }
  function face(axis:'x'|'z',line:number,l:number,r:number,lo:number,hi:number,openings:readonly Opening[],
      kind:Kind='wall',thick=.30){
    const span=(a:number,b:number,y:number,z:number,k:Kind)=>{
      if(axis==='x')solid(k,a,b,line-thick/2,line+thick/2,y,z)
      else solid(k,line-thick/2,line+thick/2,a,b,y,z)
    }
    let last=l
    for(const [m,w,sill=0,head=sill?4.59:2.78] of openings){
      const p=m-w/2,q=m+w/2
      span(last,p,lo,hi,kind);span(p,q,lo,lo+sill,'sill');span(p,q,lo+head,hi,'lintel')
      last=q
    }
    span(last,r,lo,hi,kind)
  }

  // Two modest ground levels and a loading platform, not one floating
  // rectangle. Retaining faces extend below the current grade.
  solid('foundation',28,61,97,112,8.75,base)
  solid('foundation',27,83,90,97,7.88,apron)
  solid('foundation',61,83,97,113.8,8.78,yard)
  stairsUp(42.22,48.78,83,90,ground(45.5,83)+.024,apron,'z')
  stairsUp(42.45,48.55,92.8,97,apron,base,'z')
  stairsUp(68.8,75.2,91.6,97,apron,yard,'z')
  stairsUp(23.65,28,102.96,106.97,ground(23.65,105)+.024,base,'x')
  stairsUp(42.9,48.1,112,116.1,Math.min(base-.05,ground(45.5,116.1)+.024),base,'-z')
  stairsUp(61,64.58,104.12,107.88,yard,base,'-x')
  for(const [i,m,l,r,level] of [[0,90,27.03,42.22,apron],[0,90,48.78,82.97,apron],
    [0,113.8,61.05,69.65,yard],[0,113.8,74.35,82.95,yard],[1,82.92,90.08,97,apron],
    [1,82.92,97,113.72,yard]]){
    face(i===0?'x':'z',m,l,r,level,level+.78,[],'rail',.15)
  }

  // Brick shell with working openings and real light entering above the
  // lower loading apron. No door is represented by a flat texture.
  const sill=2.42
  face('x',97.15,28,61,base,cap,[[32.7,4.65,sill],[38.15,3.32,sill],[45.5,6.5,0,4.19],[53.14,4.25,sill],[58.24,2.97,sill]])
  face('x',111.85,28,61,base,cap,[[32.45,4.6,sill],[38.25,3.67,sill],[45.5,4.25,0,3.21],[53.44,4.54,sill],[58.65,2.58,sill]])
  face('z',28.15,97.30,111.70,base,cap,[[100,3.18,sill],[105,3.38,0,3.09],[109.75,2.68,sill]])
  face('z',60.85,97.30,111.70,base,cap,[[99.95,3.01,sill],[106,3.77,0,3.45],[110,2.54,sill]])
  solid('roof',27.54,61.46,96.62,112.43,cap,cap+.14)
  solid('roof',28.2,60.8,99.05,110.25,cap+.14,cap+.26)
  solid('roof',28.67,60.33,101.92,107.5,cap+.26,cap+.34)
  solid('roof',41.35,49.65,93.33,97.05,15.29,15.54)
  for(const [i,j] of [[41.63,93.65],[49.37,93.65],[31.97,102.7],[57.01,102.7],[31.97,108.9],[57.01,108.9]]){
    const lo=j<97?apron:base,hi=j<97?15.29:cap
    solid('column',i-.19,i+.19,j-.19,j+.19,lo,hi)
  }
  for(const [l,r,n,s,h] of [[29.3,33.4,98.05,99.45,.96],[56.2,59.6,99.25,100.84,1.18],
    [33.7,37.4,108.4,110.6,1.30],[51.72,54.36,110.1,111.36,.85]]){
    solid('partition',l,r,n,s,base,base+h)
  }

  // Two parallel reusable cargo bays. The aisle is a measured 8.2 m
  // clear between rows; one container has an open, traversable south end.
  const crates=[
    ['west-forward',65.4,68,97.34,103.05,'oxide-blue',null],
    ['west-return',65.4,68,105.42,111.44,'brick-red',null],
    ['east-forward',76.2,78.8,97.46,103.48,'olive',null],
    ['east-return',76.2,78.8,104.84,110.86,'sand','south'],
  ] as const satisfies readonly (readonly [string,number,number,number,number,Container['finish'],Container['open']])[]
  const height=2.63
  const containers=crates.map(([id,l,r,n,s,finish,open]):Container=>{
    if(open){
      solid('partition',l,l+.11,n,s,yard,yard+height)
      solid('partition',r-.11,r,n,s,yard,yard+height)
      solid('partition',l+.11,r-.11,n,n+.11,yard,yard+height)
      solid('roof',l,r,n,s,yard+height-.105,yard+height)
    }else solid('partition',l,r,n,s,yard,yard+height)
    return {id,...box(l,r,n,s),level:yard,height,finish,open}
  })
  const paving=[box(38,53,80.8,90),box(19.5,28,100.2,108.8),box(32,81,112,120)]
  const clearings=[box(27,83,90,113.8),...paving]
  const waypoints=[[45.5,81],[45.5,90.5],[45.5,101.9],[45.5,106],[60.92,106],[64.58,106],
    [64.58,104.27],[72,104.27],[72,114.9],[72,118],[45.5,118],[45.5,108.7],[45.5,101.9],[45.5,90.5],[45.5,81]]
    .map(([i,j])=>at(i,j))
  return {centre,base,apron:{...box(27,83,90,97),level:apron},yard:{...box(61,83,97,113.8),level:yard},
    warehouse:{...box(28,61,97,112),level:base,head:cap-base},containers,
    bounds:box(23.4,83.15,82.9,116.25),walls,floors,stairs,paving,clearings,waypoints,entry:at(45.5,81)}
}

let cargo:GeoCargo|undefined
export function exteriorGeorgopol():GeoCargo{return cargo??=buildCargo()}
export function exteriorGeorgopolArrival(){return {...exteriorGeorgopol().entry,yaw:Math.PI}}
