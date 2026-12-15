import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type TatMokBuilding=CampHall&Readonly<{
  id:'open-log-barn'|'side-woodshed';finish:'weathered-larch'|'tin-wood'
  base:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type TatMokStack=Readonly<{shell:CampHallBox;axis:'x'|'z';count:number}>
export type TatMokSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly TatMokBuilding[];stacks:readonly TatMokStack[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Tat Mok')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorTatMokArea=rect(84,124,-117,-49)
export const exteriorTatMokFocus=at(102,-91)

// Two original rural shells on an existing dry bench; no machinery,
// real-world floor plan, or new intervention to terrain and roads.
function buildSite():TatMokSite{
  const barn=(():TatMokBuilding=>{
    const g=builder(),l=91,r=114,n=-107,s=-91
    const base=g.foundation(l,r,n,s),cap=base+4.52,ceil=cap-.23
    g.approach('north',n,102,4.34,base)
    g.approach('south',s,102,10.02,base)
    g.approach('east',r,-97.2,2.79,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [94.73,2.82,1.95,3.44],[102,4.34,0,3.55],[109.51,3.22,1.88,3.46],
    ])
    // Wide open face, a full header and narrower framed bays to either side.
    g.face('x',s-.12,l,r,base,ceil,[
      [94.18,2.45,1.51,3.41],[102,10.02,0,3.82],[110.4,2.71,1.42,3.37],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-103.78,2.76,1.67,3.33],[-98.74,2.89,1.72,3.41],[-94.54,2.71,1.70,3.37],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [-103.05,3.16,1.69,3.35],[-97.2,2.79,0,3.02],[-93.05,2.33,1.68,3.33],
    ])
    for(const x of [96.46,107.54]){
      const z=-91.47
      g.solid('column',x-.146,x+.146,z-.132,z+.132,base,ceil)
    }
    for(const [x,z] of [[92.11,-104.31],[112.70,-103.92],[92.12,-94.34],[112.95,-93.74]])
      g.solid('column',x-.115,x+.115,z-.114,z+.114,base,ceil)
    g.solid('sill',91.55,95.60,-101.56,-99.25,base,base+.68)
    g.solid('sill',108.54,113.38,-106.41,-104.94,base,base+.64)
    const roof=g.solid('roof',l-.40,r+.41,n-.36,s+.58,ceil,cap)!
    return {id:'open-log-barn',finish:'weathered-larch',base,bounds:rect(l,r,n,s),roof,
      pitch:{h:2.24,a:6.52,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const shed=(():TatMokBuilding=>{
    const g=builder(),l=94,r=111,n=-72,s=-57
    const base=g.foundation(l,r,n,s),cap=base+3.12,ceil=cap-.21
    // Crosswise entry and ridge distinguish this small shell and keep the
    // centre of the yard open north to south between the two buildings.
    g.approach('west',l,-64.5,2.91,base)
    g.approach('east',r,-64.5,2.81,base)
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-68.91,2.30,1.22,2.59],[-64.5,2.91],[-59.76,2.49,1.21,2.57],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [-69.08,2.44,1.21,2.58],[-64.5,2.81],[-59.86,2.46,1.17,2.56],
    ])
    g.face('x',n+.12,l,r,base,ceil,[[97.31,2.35,1.30,2.62],[103.57,2.62,1.32,2.65],[108.05,2.54,1.24,2.61]])
    g.face('x',s-.12,l,r,base,ceil,[[97.02,2.31,1.22,2.59],[103.20,2.67,1.28,2.62],[108.11,2.29,1.24,2.59]])
    g.face('z',101.12,n+.24,s-.24,base,ceil,[[-64.5,3.15,0,2.55]],'partition',.18)
    g.solid('sill',94.62,97.78,-70.56,-68.28,base,base+.59)
    g.solid('sill',107.33,110.53,-60.74,-58.13,base,base+.65)
    const roof=g.solid('roof',l-.35,r+.37,n-.34,s+.39,ceil,cap)!
    return {id:'side-woodshed',finish:'tin-wood',base,bounds:rect(l,r,n,s),roof,
      pitch:{h:1.29,a:0,c:4.05},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[barn,shed],staticProps=builder()
  function stack(axis:TatMokStack['axis'],x:number,z:number,w:number,d:number,height:number,count:number):TatMokStack{
    const [l,r,n,s]=[x-w/2,x+w/2,z-d/2,z+d/2]
    let low=Infinity,high=-Infinity
    for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
      const h=ground(l+(r-l)*i/24,n+(s-n)*j/24)
      low=Math.min(low,h);high=Math.max(high,h)
    }
    return {axis,count,shell:staticProps.solid('column',l,r,n,s,low-.07,high+height)!}
  }
  const stacks=[stack('x',88.4,-83.1,4.4,2.03,.88,7),stack('z',117,-79.1,2.13,6.00,1.08,9)]
  const courts=[rect(92.41,114.60,-87.46,-74.01)]
  const paving=[...courts,rect(99.06,104.91,-113.81,-106.86),rect(96.28,108.04,-91.21,-84.12),
    rect(90.28,94.22,-67.09,-61.91),rect(110.85,115.91,-66.94,-62.10),
    rect(90.14,93.08,-84.23,-65.54),rect(113.79,119.57,-64.97,-60.21)]
  const clearings=[...paving,rect(89.53,115.64,-108.45,-89.85),rect(92.61,112.42,-73.39,-55.18),
    rect(85.08,91.82,-85.01,-81.51),rect(115.08,118.82,-83.02,-75.18)]
  const waypoints=[[102,-113],[102,-87],[102,-81],[91,-81],[91,-64.5],[114.8,-64.5],
    [119.5,-64.5],[119.5,-91],[118,-110],[102,-113]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorTatMokArea,buildings,stacks,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...buildings.flatMap(b=>b.walls),...staticProps.walls],floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:TatMokSite|undefined
export function exteriorTatMok():TatMokSite{return site??=buildSite()}
export function exteriorTatMokArrival(){
  const {entry,buildings}=exteriorTatMok(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorTatMokRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorTatMok().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
