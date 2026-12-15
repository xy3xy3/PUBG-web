import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type NovorepnoyeBuilding=CampHall&Readonly<{
  id:'window-warehouse'|'quay-workshop';finish:'light-brick'|'gray-workshop'
  bounds:Bounds;base:number;roof:CampHallBox;pitch?:Pitch;doors:readonly Door[]
}>
export type NovorepnoyeGantry=Readonly<{parts:readonly CampHallBox[];base:number;top:number}>
export type NovorepnoyeCargo=Readonly<{
  shell:CampHallBox;tone:'blue-steel'|'gray-blue'|'dull-slate'
}>
export type NovorepnoyeSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly NovorepnoyeBuilding[]
  gantry:NovorepnoyeGantry;cargo:readonly NovorepnoyeCargo[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Novorepnoye')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorNovorepnoyeArea=rect(-118,-34,-26,20)
export const exteriorNovorepnoyeFocus=at(-71,-8)

// This is an original inland harbor service yard. Both building pads follow
// the existing dry grades; no wharf or other geometry is added on the coast.
function buildSite():NovorepnoyeSite{
  const warehouse=(():NovorepnoyeBuilding=>{
    const g=builder(),l=-89,r=-52,n=-21,s=1
    const base=g.foundation(l,r,n,s),cap=base+5.54,ceil=cap-.23
    g.approach('south',s,-70,4.75,base)
    g.approach('north',n,-70,4.45,base)
    g.approach('east',r,-6.2,2.50,base)
    // High repetitive windows leave a clear aisle at grade; the wide
    // opposing doors remain aligned, with a smaller side door in the east.
    g.face('x',n+.12,l,r,base,ceil,[
      [-85.55,2.82,2.12,4.59],[-79.92,2.93,2.12,4.59],[-74.68,2.89,2.12,4.59],
      [-70,4.45,0,3.84],[-64.12,3.02,2.12,4.59],[-58.70,2.93,2.12,4.59],[-54.71,2.43,2.12,4.59],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-85.62,2.74,2.01,4.45],[-80.36,2.90,2.01,4.45],[-75.07,2.80,2.01,4.45],
      [-70,4.75,0,3.86],[-64.06,3.03,2.01,4.45],[-58.81,3.04,2.01,4.45],[-54.67,2.51,2.01,4.45],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-17.72,3.19,2.08,4.50],[-12.29,3.04,2.08,4.50],[-6.93,3.02,2.08,4.50],[-2.92,2.39,2.08,4.50],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [-17.24,3.33,2.08,4.50],[-11.85,3.02,2.08,4.50],[-6.2,2.50,0,2.92],[-2.39,2.48,2.08,4.50],
    ])
    for(const x of [-83.01,-77.52,-62.05,-56.5])for(const z of [-20.55,.55])
      g.solid('column',x-.13,x+.13,z-.15,z+.15,base,ceil)
    g.solid('sill',-88.11,-84.65,-18.39,-15.72,base,base+.67)
    g.solid('sill',-59.99,-54.23,-19.24,-17.15,base,base+.70)
    g.solid('sill',-87.91,-84.12,-1.89,.36,base,base+.64)
    const roof=g.solid('roof',l-.40,r+.42,n-.44,s+.46,ceil,cap)!
    return {id:'window-warehouse',finish:'light-brick',bounds:rect(l,r,n,s),base,roof,
      pitch:{h:2.2,a:8.7,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const workshop=(():NovorepnoyeBuilding=>{
    const g=builder(),l=-111,r=-94,n=-14,s=2
    const base=g.foundation(l,r,n,s),cap=base+3.45,ceil=cap-.23
    g.approach('south',s,-103,2.88,base)
    g.approach('north',n,-103,2.77,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [-108.56,2.81,1.42,2.70],[-103,2.77],[-97.43,2.68,1.37,2.64],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-108.12,2.51,1.30,2.64],[-103,2.88],[-97.76,2.68,1.41,2.68],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-10.72,2.54,1.38,2.67],[-5.93,2.44,1.34,2.69],[-.92,2.59,1.39,2.64],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [-9.91,2.52,1.49,2.70],[-3.34,2.21,1.44,2.62],
    ])
    g.face('x',-6.72,l+.24,r-.24,base,ceil,[[-103,3.08,0,2.54]],'partition',.19)
    g.solid('sill',-109.82,-106.65,-12.96,-10.98,base,base+.73)
    g.solid('sill',-99.54,-95.06,-2.36,-.38,base,base+.72)
    const roof=g.solid('roof',l-.24,r+.27,n-.27,s+.30,ceil,cap)!
    g.face('x',n-.111,l-.13,r+.14,cap,cap+.27,[],'sill',.15)
    g.face('x',s+.143,l-.13,r+.14,cap,cap+.27,[],'sill',.15)
    for(const x of [l-.054,r+.066])
      g.face('z',x,n-.036,s+.068,cap,cap+.27,[],'sill',.15)
    return {id:'quay-workshop',finish:'gray-workshop',bounds:rect(l,r,n,s),base,roof,
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[warehouse,workshop],props=builder()
  function range(l:number,r:number,n:number,s:number){
    let low=Infinity,high=-Infinity
    const nx=Math.ceil((r-l)*5),nz=Math.ceil((s-n)*5)
    for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++){
      const y=ground(l+(r-l)*ix/nx,n+(s-n)*iz/nz)
      low=Math.min(low,y);high=Math.max(high,y)
    }
    return {low,high}
  }
  // A fixed decorative frame with empty space underneath, not machinery.
  // The two foundations sit on the old grade independently of the legs.
  const gx=-45.55,gz=[-18.45,-8.57] as const
  const footings=gz.map(z=>({z,...range(gx-.52,gx+.52,z-.67,z+.67)}))
  const frameBase=Math.max(...footings.map(f=>f.high))+.33
  const beamBottom=frameBase+4.72,top=beamBottom+.64
  const parts=[]
  for(const {z,low} of footings){
    parts.push(props.solid('column',gx-.52,gx+.52,z-.67,z+.67,low-.085,frameBase)!)
    parts.push(props.solid('column',gx-.215,gx+.215,z-.255,z+.255,frameBase,beamBottom)!)
  }
  parts.push(props.solid('lintel',gx-.285,gx+.285,gz[0]-.275,gz[1]+.275,beamBottom,top)!)
  const gantry={parts,base:frameBase,top}

  function crate(tone:NovorepnoyeCargo['tone'],x:number,z:number,w:number,d:number,height:number){
    const [l,r,n,s]=[x-w/2,x+w/2,z-d/2,z+d/2],{low,high}=range(l,r,n,s)
    return {tone,shell:props.solid('column',l,r,n,s,low-.07,high+height)!}
  }
  const cargo=[
    crate('blue-steel',-43.16,-23.65,6.14,2.42,2.45),
    crate('gray-blue',-37.77,-16.70,2.43,6.38,2.42),
    crate('dull-slate',-41.20,6.91,4.76,2.28,2.08),
  ]

  const courts=[rect(-91,-47,4.62,13.94)]
  const paving=[...courts,
    rect(-74.2,-65.70,.9,19.15),rect(-73.31,-66.60,-24.92,-20.89),
    rect(-105.17,-100.87,1.9,10.22),rect(-105.25,-100.83,-18.50,-13.89),
    rect(-102.17,-88.1,6.24,9.05),rect(-52.2,-47.86,-7.99,-4.41),
    rect(-47.86,-43.70,-14.77,8.3),
  ]
  const clearings=[...paving,rect(-90.68,-50.92,-22.22,2.08),rect(-112.5,-92.79,-15.08,3.16),
    rect(-47.02,-44.12,-19.55,-7.61),rect(-47.18,-39.14,-25.61,-21.70),
    rect(-39.84,-35.70,-20.79,-12.60),rect(-44.43,-37.98,4.93,8.89)]
  const waypoints=[
    [-70,18],[-70,8],[-93,8],[-103,7],[-103,-18.5],[-93,-18.5],[-93,-24.8],[-70,-24.8],
    [-70,-6.2],[-48,-6.2],[-48,-13.51],[-41,-13.51],[-41,-5.6],[-45.55,-5.6],[-45.55,8],
    [-70,8],[-70,18],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorNovorepnoyeArea,buildings,gantry,cargo,courts,paving,clearings,waypoints,
    entry:waypoints[0],walls:[...buildings.flatMap(b=>b.walls),...props.walls],
    floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:NovorepnoyeSite|undefined
export function exteriorNovorepnoye():NovorepnoyeSite{return site??=buildSite()}
export function exteriorNovorepnoyeArrival(){
  const {entry,buildings}=exteriorNovorepnoye(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorNovorepnoyeRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorNovorepnoye().buildings.find(r=>r.roof===b)
  if(!building?.pitch)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
