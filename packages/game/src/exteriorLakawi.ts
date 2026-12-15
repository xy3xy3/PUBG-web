import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type LakawiBuilding=CampHall&Readonly<{
  id:'salt-roof-shed'|'coast-shelter';finish:'salt-timber'|'pale-coast'
  base:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type LakawiBoardwalk=CampHall&Readonly<{bounds:Bounds;grade:CampHallStair}>
export type LakawiSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly LakawiBuilding[];boardwalk:LakawiBoardwalk
  plots:readonly Bounds[];shoreView:Point
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Lakawi')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorLakawiArea=rect(-51,20,22,87)
export const exteriorLakawiFocus=at(-26,55)

// Original sheltered rooms and a shallow raised walkway on the same dry
// shore. The two pale surface patches are not pools, shores or new water.
function buildSite():LakawiSite{
  function crest(l:number,r:number,n:number,s:number){
    let max=-Infinity
    for(let i=0;i<=28;i++)for(let j=0;j<=25;j++)
      max=Math.max(max,ground(l+(r-l)*i/28,n+(s-n)*j/25))
    return max
  }
  const salt=(():LakawiBuilding=>{
    const g=builder(),l=-43,r=-24,n=33,s=49
    const base=crest(l,r,n,s)+.48,deck=.25,cap=base+3.29,ceil=cap-.22
    g.solid('floor',l,r,n,s,base-deck,base)
    for(const x of [-42.62,-36.92,-31.38,-24.45])for(const z of [33.44,48.55])
      g.solid('column',x-.118,x+.118,z-.128,z+.128,ground(x,z)-.10,base-deck)
    g.approach('north',n,-34,3.31,base)
    g.doors.push({side:'south',entry:at(-28.85,50.08),inside:at(-28.85,47.87),width:3.42})
    g.approach('east',r,44.36,2.64,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [-39.46,2.73,1.21,2.64],[-34,3.31],[-28.04,2.79,1.15,2.62],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-39.48,2.82,1.17,2.62],[-34.31,2.58,1.20,2.61],[-28.85,3.42],[-25.42,1.59,1.25,2.64],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [36.76,2.71,1.17,2.64],[41.42,2.60,1.19,2.65],[46.22,2.65,1.18,2.60],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [36.73,2.58,1.15,2.62],[40.25,2.40,1.18,2.62],[44.36,2.64],[47.43,1.64,1.24,2.62],
    ])
    g.face('z',-38.31,n+.24,s-.24,base,ceil,[[37.61,2.42],[44.61,2.56]],'partition',.17)
    g.solid('sill',-42.19,-39.20,45.37,48.48,base,base+.54)
    g.solid('sill',-28.93,-24.66,33.60,35.45,base,base+.60)
    const roof=g.solid('roof',l-.38,r+.37,n-.40,s+.41,ceil,cap)!
    return {id:'salt-roof-shed',finish:'salt-timber',base,bounds:rect(l,r,n,s),roof,pitch:{h:1.86,a:4.86,c:0},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const shelter=(():LakawiBuilding=>{
    const g=builder(),l=-33,r=-18,n=65,s=79
    const base=crest(l,r,n,s)+.74,deck=.23,cap=base+2.94,ceil=cap-.216
    g.solid('floor',l,r,n,s,base-deck,base)
    for(const x of [-32.62,-25.65,-18.42])for(const z of [65.46,78.56])
      g.solid('column',x-.116,x+.116,z-.125,z+.125,ground(x,z)-.10,base-deck)
    g.doors.push({side:'north',entry:at(-28.85,63.86),inside:at(-28.85,66.11),width:2.84})
    g.approach('south',s,-25,2.75,base)
    g.approach('west',l,72.19,3.16,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [-28.85,2.84],[-24.39,2.30,1.12,2.55],[-20.68,2.20,1.11,2.56],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-30.19,2.44,1.15,2.58],[-25,2.75],[-20.43,2.35,1.10,2.59],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [68.07,2.24,1.14,2.57],[72.19,3.16,0,2.56],[76.47,2.32,1.17,2.55],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [68.26,2.28,1.15,2.54],[73.36,2.66,1.16,2.57],[77.18,1.68,1.20,2.55],
    ])
    g.solid('sill',-21.69,-18.67,65.66,67.17,base,base+.51)
    g.solid('sill',-21.72,-18.57,75.43,77.59,base,base+.55)
    const roof=g.solid('roof',l-.36,r+.37,n-.36,s+.36,ceil,cap)!
    return {id:'coast-shelter',finish:'pale-coast',base,bounds:rect(l,r,n,s),roof,pitch:{h:1.53,a:0,c:3.72},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const boardwalk=(():LakawiBoardwalk=>{
    const g=builder(),l=-31.06,r=-26.64,n=49,s=65,hi=52.72,lo=60.58,board=.22
    g.solid('floor',l,r,n,hi,salt.base-board,salt.base)
    g.solid('floor',l,r,lo,s,shelter.base-board,shelter.base)
    g.run(l,r,hi,lo,shelter.base,salt.base,'-z')
    const grade=g.stairs[0]
    for(const x of [l+.24,r-.24]){
      for(const [z,y] of [[49.55,salt.base],[51.90,salt.base],[61.23,shelter.base],[64.47,shelter.base]])
        g.solid('column',x-.105,x+.105,z-.102,z+.102,ground(x,z)-.090,y-board)
    }
    for(const x of [l+.066,r-.066]){
      g.face('z',x,49.25,52.40,salt.base,salt.base+.76,[],'rail',.132)
      g.face('z',x,60.82,64.75,shelter.base,shelter.base+.76,[],'rail',.132)
    }
    return {bounds:rect(l,r,n,s),grade,walls:g.walls,floors:g.floors,stairs:g.stairs,entry:at(-28.85,49.85)}
  })()

  const buildings=[salt,shelter]
  const plots=[rect(-1.38,8.55,36.47,48.42),rect(-16.83,-6.92,64.18,75.88)]
  const courts=[rect(-39.49,-14.83,51.20,63.95)]
  const paving=[...courts,rect(-36.85,-31.17,24.54,33.21),rect(-27.65,-22.24,78.74,85.3),
    rect(-40.82,-32.76,69.66,74.72),rect(-24.20,-17.01,41.97,46.78),
    rect(-17.73,-14.02,37.05,63.82)]
  const clearings=[...paving,...plots,rect(-44.31,-22.7,31.97,50.31),rect(-34.27,-16.78,63.89,80.22)]
  const shoreView=at(17.3,59.1)
  const waypoints=[[-34,25],[-34,42.8],[-28.85,44.2],[-28.85,68.6],[-25,74.70],
    [-25,84.20],[-40,84.20],[-45,69],[-48,53],[-48,39],[-47,26],[-34,25]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorLakawiArea,buildings,boardwalk,plots,shoreView,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...buildings.flatMap(b=>b.walls),...boardwalk.walls],
    floors:[...buildings.flatMap(b=>b.floors),...boardwalk.floors],
    stairs:[...buildings.flatMap(b=>b.stairs),...boardwalk.stairs]}
}

let site:LakawiSite|undefined
export function exteriorLakawi():LakawiSite{return site??=buildSite()}
export function exteriorLakawiArrival(){
  const {entry,buildings}=exteriorLakawi(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorLakawiRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorLakawi().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
