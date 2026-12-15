import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Side='north'|'south'|'west'|'east'
type Door=Readonly<{side:Side;entry:Point;inside:Point;width:number}>
type Opening=readonly [mid:number,width:number,sill?:number,head?:number]
export type CampAlphaBuilding=CampHall&Readonly<{
  id:string;finish:'ash-concrete'|'weathered-concrete'|'corrugated';
  bounds:Bounds;base:number;roof:CampHallBox;doors:readonly Door[]
}>
export type CampAlphaSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly CampAlphaBuilding[];
  paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Camp Alpha')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const rect=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
const ground=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight('sanhok',p.x,p.z)}
export const exteriorCampAlphaArea:Bounds=rect(-85,-20,-91,-22)
// Look between the two rooms to keep the outside staircase in portrait view.
export const exteriorCampAlphaFocus=at(-60,-57)

// Flat-roof concrete outbuildings and a visibly open sheet canopy are
// original survey geometry on the dry northwest bench, not copied plans.
// The two existing road approaches, east hillside and coastline are kept.
function buildSite():CampAlphaSite{
  function builder(){
    const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:Door[]=[]
    function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
      if(r<=l||s<=n||hi<=lo)return
      const box:CampHallBox={kind,...rect(l,r,n,s),y:(lo+hi)*.5,h:hi-lo}
      const group=kind==='floor'||kind==='foundation'||kind==='roof'?floors:walls
      group.push(box)
      return box
    }
    function run(l:number,r:number,n:number,s:number,lo:number,hi:number,up:CampHallStair['up']){
      stairs.push({...rect(l,r,n,s),low:lo,high:hi,up})
    }
    function face(axis:'x'|'z',at:number,l:number,r:number,y:number,top:number,
        openings:readonly Opening[]=[],kind:Kind='wall',thick=.24){
      const span=(a:number,b:number,lo:number,hi:number,k:Kind)=>{
        if(axis==='x')solid(k,a,b,at-thick/2,at+thick/2,lo,hi)
        else solid(k,at-thick/2,at+thick/2,a,b,lo,hi)
      }
      let last=l
      for(const [mid,w,sill=0,head=sill?2.47:2.55] of openings){
        const a=mid-w/2,b=mid+w/2
        span(last,a,y,top,kind);span(a,b,y,y+sill,'sill');span(a,b,y+head,top,'lintel')
        last=b
      }
      span(last,r,y,top,kind)
    }
    function foundation(l:number,r:number,n:number,s:number){
      let min=Infinity,max=-Infinity
      for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
        const g=ground(l+(r-l)*i/24,n+(s-n)*j/24)
        min=Math.min(min,g);max=Math.max(max,g)
      }
      const base=max+.15
      solid('foundation',l,r,n,s,min-.14,base)
      return base
    }
    function approach(side:Side,wall:number,mid:number,width:number,base:number){
      const xAxis=side==='east'||side==='west',dir=side==='east'||side==='south'?1:-1
      const pos=(u:number,v:number)=>xAxis?at(u,v):at(v,u)
      const height=(u:number,v:number)=>xAxis?ground(u,v):ground(v,u)
      const span=width+.53,edge=wall+dir*.64
      const strip=(lo:number,hi:number,v:number,q:number)=>{
        const left=Math.min(lo,hi),right=Math.max(lo,hi)
        return xAxis?[left,right,v,q] as const:[v,q,left,right] as const
      }
      const v=mid-span/2,q=mid+span/2
      function bottom(u:number){
        return Math.min(height(u,mid),height(u,v),height(u,q))
      }
      solid('foundation',...strip(wall,edge,v,q),Math.min(base-.1,bottom(edge)-.17),base)
      let distance=1.85
      for(;distance<5.9&&(base-bottom(edge+dir*distance))>.34*distance;distance+=.25){}
      const end=edge+dir*distance
      const low=Math.min(base-.025,bottom(end)+.025)
      run(...strip(edge,end,v,q),low,base,xAxis?(dir>0?'-x':'x'):(dir>0?'-z':'z'))
      doors.push({side,entry:pos(end+dir*.83,mid),inside:pos(wall-dir*1.10,mid),width})
    }
    return {walls,floors,stairs,doors,solid,run,face,foundation,approach}
  }

  const south=(():CampAlphaBuilding=>{
    const g=builder(),l=-76,r=-55,n=-43,s=-32
    const base=g.foundation(l,r,n,s),cap=base+3.21,ceil=cap-.23
    g.face('x',n+.12,l,r,base,ceil,[[-71.75,2.22,1.06],[-63,2.66],[-57.5,2.31,1.09]])
    g.face('x',s-.12,l,r,base,ceil,[[-72.81,2.44,1.04],[-61.27,2.9,1.11]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-37.8,2.7]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-40.4,1.68,1.31],[-36.9,2.9]])
    // Work alcove, not a hidden solid across the walk-through bay.
    g.face('z',-67.65,-42.76,-39.27,base,ceil,[],'partition',.18)
    g.solid('sill',-74.77,-71.34,-33.84,-32.42,base,base+.77)
    g.solid('sill',-59.18,-56.02,-33.75,-32.39,base,base+.65)
    g.approach('east',r,-36.9,2.9,base)
    g.approach('west',l,-37.8,2.7,base)
    g.approach('north',n,-63,2.66,base)
    const roof=g.solid('roof',l-.25,r+.25,n-.25,s+.25,ceil,cap)!
    const west=-74,east=-65.9,north=-30.95,south=-28.35
    const low=ground(west,(north+south)/2)+.024
    g.run(west,east,north,south,low,cap,'x')
    g.solid('floor',east,-62,s+.25,south,ceil,cap)
    for(const [x,z] of [[-65.3,-28.59],[-62.22,-28.6]])
      g.solid('column',x-.13,x+.13,z-.15,z+.15,ground(x,z)-.04,ceil)
    for(const [side,z] of [[-1,north-.09],[1,south+.09]] as const){
      for(let i=0;i<6;i++){
        const start=west+(east-west)*i/6,stop=west+(east-west)*(i+1)/6
        const h=low+(cap-low)*i/6
        g.face('x',z,start,stop,h-.045,h+.85,[],'rail',.14)
      }
      if(side>0)g.face('x',z,east,-61.96,cap,cap+.94,[],'rail',.14)
    }
    g.face('z',-62.10,-31.88,-28.34,cap,cap+.92,[],'rail',.14)
    g.face('z',-65.9,-31.88,-30.99,cap,cap+.92,[],'rail',.14)
    for(const [axis,along,a,b] of [['x',n-.12,l-.1,r+.1],['x',s+.12,l-.1,-65.93],
      ['x',s+.12,-62.03,r+.1],['z',l-.10,n-.12,s+.12],['z',r+.10,n-.12,s+.12]] as const)
      g.face(axis,along,a,b,cap,cap+.28,[],'sill',.18)
    return {walls:g.walls,floors:g.floors,stairs:g.stairs,doors:g.doors,id:'south-workroom',finish:'ash-concrete',bounds:rect(l,r,n,s),base,roof,entry:g.doors[0].entry}
  })()

  const north=(():CampAlphaBuilding=>{
    const g=builder(),l=-65,r=-43,n=-84,s=-74
    const base=g.foundation(l,r,n,s),cap=base+3.00,ceil=cap-.24
    g.face('x',n+.12,l,r,base,ceil,[[-59.6,2.32,1.23],[-48.76,2.44,1.19]])
    g.face('x',s-.12,l,r,base,ceil,[[-61.6,2.07,1.24],[-54.6,2.84],[-48.68,2.23,1.16]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-79.1,2.65]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-78.8,2.43,1.05]])
    g.face('z',-52.42,-83.76,-77.4,base,ceil,[[-80.48,2.12]],'partition',.18)
    g.solid('sill',-64.31,-61.83,-83.64,-82.1,base,base+.88)
    g.solid('sill',-48.11,-45.08,-76.33,-74.5,base,base+.64)
    g.approach('south',s,-54.6,2.84,base)
    g.approach('west',l,-79.1,2.65,base)
    const roof=g.solid('roof',l-.25,r+.25,n-.25,s+.25,ceil,cap)!
    return {walls:g.walls,floors:g.floors,stairs:g.stairs,doors:g.doors,id:'north-store',finish:'weathered-concrete',bounds:rect(l,r,n,s),base,roof,entry:g.doors[0].entry}
  })()

  const shed=(():CampAlphaBuilding=>{
    const g=builder(),l=-49,r=-35,n=-57,s=-50
    const base=g.foundation(l,r,n,s),cap=base+2.94,ceil=cap-.14
    for(const x of [-48.53,-42.08,-35.41])for(const z of [-56.49,-50.54])
      g.solid('column',x-.105,x+.105,z-.12,z+.12,base,ceil)
    for(const z of [-56.49,-50.54])
      g.solid('lintel',-48.68,-35.30,z-.105,z+.105,ceil-.18,ceil)
    g.solid('sill',-48.18,-45.23,-56.40,-55.72,base,base+.71)
    g.approach('east',r,-53.47,3.9,base)
    g.approach('west',l,-53.47,3.9,base)
    const roof=g.solid('roof',l-.36,r+.36,n-.36,s+.36,ceil,cap)!
    return {walls:g.walls,floors:g.floors,stairs:g.stairs,doors:g.doors,id:'open-canopy',finish:'corrugated',bounds:rect(l,r,n,s),base,roof,entry:g.doors[0].entry}
  })()

  const buildings=[south,north,shed]
  const paving=[
    rect(-33,-21.5,-42,-26.5),rect(-76,-28,-49,-43.5),rect(-58,-48,-73.8,-48),
    rect(-49,-28,-57.8,-52.2),rect(-61,-32,-72.8,-67.6),rect(-79,-74,-43,-33),
  ]
  const clearings=[...paving,rect(-79.3,-51,-46.1,-27.7),rect(-68.8,-42.3,-85.1,-70.3),rect(-50.2,-33.9,-58.2,-49.4)]
  const waypoints=[
    [-24,-25],[-31,-41],[-51,-37],[-63,-37.3],[-63,-47.5],
    [-54.6,-63],[-54.6,-70.7],[-54.6,-79.1],[-70,-79.1],
    [-70,-65],[-52,-64],[-35,-62],[-27,-73],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorCampAlphaArea,buildings,paving,clearings,waypoints,
    entry:at(-24,-25),walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),
    stairs:buildings.flatMap(b=>b.stairs)}
}

let site:CampAlphaSite|undefined
export function exteriorCampAlpha():CampAlphaSite{return site??=buildSite()}
export function exteriorCampAlphaArrival(){return {...exteriorCampAlpha().entry,yaw:Math.atan2(-28,22)}}
