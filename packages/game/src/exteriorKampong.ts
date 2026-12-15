import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type KampongBuilding=CampHall&Readonly<{
  id:'stilt-house'|'road-workroom';finish:'brush-timber'|'gray-roadside'
  base:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type KampongSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly KampongBuilding[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Kampong')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorKampongArea=rect(-91,-57,40.24,99.5)
export const exteriorKampongFocus=at(-75,65)

// Original small buildings on the dry side of the old road. The open space
// below the stilt floor follows the terrain; it isn't a dock or a new beach.
function buildSite():KampongSite{
  const stilt=(():KampongBuilding=>{
    const g=builder(),l=-86,r=-69,n=49,s=63
    let high=-Infinity
    for(let i=0;i<=34;i++)for(let j=0;j<=28;j++)
      high=Math.max(high,ground(l+(r-l)*i/34,n+(s-n)*j/28))
    const base=high+2.37,board=.25,cap=base+3.16,ceil=cap-.22
    g.solid('floor',l,r,n,s,base-board,base)
    for(const x of [-85.57,-80.10,-74.71,-69.45])for(const z of [49.48,62.55]){
      const crest=Math.min(ground(x-.15,z-.15),ground(x+.15,z+.15),ground(x-.15,z+.15),ground(x+.15,z-.15))
      g.solid('column',x-.15,x+.15,z-.15,z+.15,crest-.085,base-board)
    }
    for(const x of [-85.57,-69.45]){
      const z=59.25
      g.solid('column',x-.14,x+.14,z-.14,z+.14,ground(x,z)-.10,base-board)
    }

    // Independent landings make long usable ramps on the existing grade;
    // both wings leave the centre east–west lane below the house unobstructed.
    const mid=-77.5
    function stairs(side:'north'|'south',wall:number,end:number,door:number){
      const dir=side==='north'?-1:1,edge=wall+dir*.67
      const a=mid-(door+.70)/2,b=mid+(door+.70)/2
      g.solid('floor',a,b,Math.min(wall,edge),Math.max(wall,edge),base-board,base)
      for(const x of [a+.16,b-.16]){
        const z=edge-dir*.13
        g.solid('column',x-.106,x+.106,z-.106,z+.106,ground(x,z)-.085,base-board)
      }
      const landing=Math.min(ground(a,end),ground(mid,end),ground(b,end))+.026
      g.run(a,b,Math.min(edge,end),Math.max(edge,end),landing,base,dir<0?'z':'-z')
      g.doors.push({side,entry:at(mid,end+dir*.76),inside:at(mid,wall-dir*1.12),width:door})
    }
    stairs('south',s,72.85,2.82)
    stairs('north',n,41.24,2.64)
    g.face('x',n+.12,l,r,base,ceil,[
      [-83.16,2.62,1.10,2.57],[-77.5,2.64],[-72.41,2.69,1.12,2.61],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-82.94,2.71,1.07,2.58],[-77.5,2.82],[-72.33,2.71,1.12,2.60],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [52.45,2.43,1.10,2.58],[57.52,2.58,1.13,2.57],[60.77,1.76,1.21,2.58],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [52.13,2.32,1.05,2.58],[57.27,2.73,1.12,2.59],[60.74,1.68,1.16,2.57],
    ])
    g.face('z',-73.68,n+.24,s-.24,base,ceil,[[54.06,2.40],[59.16,2.45]],'partition',.17)
    g.solid('sill',-85.16,-82.61,59.81,62.37,base,base+.61)
    g.solid('sill',-72.32,-69.64,49.59,51.70,base,base+.70)
    const roof=g.solid('roof',l-.39,r+.43,n-.36,s+.39,ceil,cap)!
    return {id:'stilt-house',finish:'brush-timber',base,bounds:rect(l,r,n,s),roof,pitch:{h:1.77,a:4.31,c:0},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const workshop=(():KampongBuilding=>{
    const g=builder(),l=-85,r=-68,n=78,s=92
    const base=g.foundation(l,r,n,s),cap=base+3.30,ceil=cap-.22
    // A compact north flight leaves a 2.75 m cross-lane between the
    // two stairs. The arrival point stays on the actual old grade.
    const door=-76.5,width=4.04,edge=n-.64,end=75.60
    const a=door-(width+.53)/2,b=door+(width+.53)/2
    const bottom=(z:number)=>Math.min(ground(a,z),ground(door,z),ground(b,z))
    g.solid('foundation',a,b,edge,n,Math.min(base-.10,bottom(edge)-.17),base)
    g.run(a,b,end,edge,Math.min(base-.025,bottom(end)+.025),base,'z')
    g.doors.push({side:'north',entry:at(door,end-.83),inside:at(door,n+1.10),width})
    g.approach('south',s,door,2.72,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [-82.16,2.35,1.34,2.67],[-76.5,4.04,0,2.75],[-70.88,2.28,1.37,2.67],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-82.19,2.21,1.28,2.66],[-76.5,2.72],[-71.22,2.38,1.31,2.64],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[81.48,2.40,1.23],[87.82,2.48,1.20]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[81.64,2.38,1.25],[88.16,2.40,1.25]])
    g.face('x',84.82,l+.24,r-.24,base,ceil,[[-76.5,3.24,0,2.54]],'partition',.18)
    g.solid('sill',-84.41,-81.05,85.27,88.21,base,base+.64)
    g.solid('sill',-72.56,-68.58,78.68,80.75,base,base+.72)
    const awningEnd=75.29,beam=base+2.59
    g.solid('roof',-82.29,-70.62,awningEnd,n,beam,beam+.15)
    for(const x of [-81.94,-70.99]){
      const z=75.84
      g.solid('column',x-.112,x+.112,z-.12,z+.12,ground(x,z)-.09,beam)
    }
    const roof=g.solid('roof',l-.34,r+.35,n-.38,s+.36,ceil,cap)!
    return {id:'road-workroom',finish:'gray-roadside',base,bounds:rect(l,r,n,s),roof,pitch:{h:1.29,a:4.79,c:0},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[stilt,workshop]
  const courts=[rect(-88.6,-65.12,69.02,77.97),rect(-87.02,-64.86,55.19,57.19)]
  const paving=[...courts,rect(-80.14,-75.01,40.61,49.09),rect(-80.26,-74.61,62.88,72.86),
    rect(-79.62,-73.40,74.81,78.14),rect(-79.15,-73.81,91.84,97.32),
    rect(-89.4,-86.48,50.22,70.99),rect(-69.14,-65.21,56.06,76.86),rect(-67.83,-63.94,76.36,94.68),
  ]
  const clearings=[...paving,rect(-87.55,-67.55,48.07,64.03),rect(-86.18,-66.91,74.51,93.09)]
  const waypoints=[
    [-77.5,75],[-77.5,40.48],[-89,40.48],[-89,56.2],[-65.3,56.2],[-65.3,74.6],
    [-76.5,74.6],[-76.5,96.7],[-63.7,96.7],[-63.7,72.4],[-77.5,75],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorKampongArea,buildings,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}
let site:KampongSite|undefined
export function exteriorKampong():KampongSite{return site??=buildSite()}
export function exteriorKampongArrival(){
  const {entry,buildings}=exteriorKampong(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorKampongRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorKampong().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
