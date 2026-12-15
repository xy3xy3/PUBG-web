import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type PrimorskBuilding=CampHall&Readonly<{
  id:'two-tone-house'|'yard-workshop';finish:'coastal-plaster'|'gray-workshop'
  base:number;upper?:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type PrimorskSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly PrimorskBuilding[];edging:readonly CampHallBox[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[]
  waypoints:readonly Point[];vistaRoute:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Primorsk')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorPrimorskArea=rect(-120,-51,-116,-63)
export const exteriorPrimorskFocus=at(-88,-91)

// Original coastal architecture on the old dry bench. The distant view is
// only an unbuilt route over the existing terrain, not a modified shore.
function buildSite():PrimorskSite{
  const home=(():PrimorskBuilding=>{
    const g=builder(),l=-115,r=-93,n=-103,s=-84
    const base=g.foundation(l,r,n,s),upper=base+3.12,cap=upper+3.06,slab=.23
    g.approach('north',n,-104,2.74,base)
    g.approach('south',s,-104,2.62,base)
    const left=-99,right=-96.18,head=-100,foot=-92.10
    for(const [x,X,z,Z] of [[l,left,n,s],[right,r,n,s],[left,right,n,head],[left,right,foot,s]])
      g.solid('floor',x,X,z,Z,upper-slab,upper)
    g.run(left,right,head,foot,base,upper,'-z')
    for(const x of [left-.08,right+.08])
      g.face('z',x,head,foot,upper,upper+.94,[],'rail',.16)
    g.face('x',foot+.08,left-.16,right+.16,upper,upper+.94,[],'rail',.16)

    const lower=upper-slab,high=cap-slab
    g.face('x',n+.12,l,r,base,lower,[
      [-111.31,2.40,1.06],[-107.39,2.12,1.08],[-104,2.74],[-100.53,2.32,1.08],[-96.85,2.40,1.10],
    ])
    g.face('x',s-.12,l,r,base,lower,[
      [-111.35,2.57,1.05],[-107.61,2.23,1.07],[-104,2.62],[-100.28,2.47,1.13],[-96.56,2.36,1.09],
    ])
    g.face('x',n+.12,l,r,upper,high,[
      [-111.29,2.48,1.12],[-107.59,2.15,1.10],[-103.82,2.1,1.10],[-100.29,2.2,1.12],[-96.60,2.41,1.08],
    ])
    g.face('x',s-.12,l,r,upper,high,[
      [-111.23,2.61,1.09],[-107.43,2.23,1.11],[-103.93,2.12,1.13],[-100.19,2.48,1.12],[-96.36,2.14,1.06],
    ])
    for(const y of [base,upper]){
      const top=y===base?lower:high
      g.face('z',l+.12,n+.24,s-.24,y,top,[[-99.64,2.36,1.08],[-94.21,2.34,1.12],[-88.55,2.73,1.07]])
      g.face('z',r-.12,n+.24,s-.24,y,top,[
        [-99.05,2.30,1.12],[-94.01,2.64,1.08],[-89.35,2.45,y===base?1.08:0],[-85.68,2.26,1.08],
      ])
    }
    g.face('z',-110.12,n+.24,s-.24,base,lower,[[-99.39,2.56],[-88.42,2.49]],'partition',.18)
    g.face('x',-93.75,l+.24,-110.21,base,lower,[],'partition',.18)
    g.solid('sill',-114.33,-111.29,-101.96,-100.17,base,base+.73)
    g.solid('sill',-114.22,-111.16,-86.33,-84.52,upper,upper+.64)
    g.solid('sill',-106.9,-103.18,-102.44,-101.24,upper,upper+.55)

    // Side gallery uses the same slab and perimeter as the renderer,
    // with open ground beneath it and no access treated as an extra storey.
    const edge=-90.61,galleryN=-92.16,galleryS=-86.44
    g.solid('floor',r,edge,galleryN,galleryS,upper-slab,upper)
    g.face('z',edge-.074,galleryN+.148,galleryS-.148,upper,upper+.97,[],'rail',.148)
    for(const z of [galleryN+.074,galleryS-.074]){
      g.face('x',z,r,edge,upper,upper+.97,[],'rail',.148)
      const x=edge-.25
      g.solid('column',x-.108,x+.108,z-.108,z+.108,ground(x,z)-.075,upper-slab)
    }
    const roof=g.solid('roof',l-.34,r+.35,n-.36,s+.37,high,cap)!
    return {id:'two-tone-house',finish:'coastal-plaster',base,upper,bounds:rect(l,r,n,s),roof,
      pitch:{h:1.78,a:4.35,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const workshop=(():PrimorskBuilding=>{
    const g=builder(),l=-76,r=-57,n=-91,s=-75
    const base=g.foundation(l,r,n,s),cap=base+3.29,high=cap-.22
    g.approach('north',n,-66.50,2.91,base)
    g.approach('south',s,-66.50,2.78,base)
    g.face('x',n+.12,l,r,base,high,[[-72.33,2.81,1.36,2.67],[-66.50,2.91],[-60.86,2.67,1.32,2.65]])
    g.face('x',s-.12,l,r,base,high,[[-72.21,2.80,1.29,2.62],[-66.50,2.78],[-60.77,2.64,1.33,2.66]])
    g.face('z',l+.12,n+.24,s-.24,base,high,[[-87.41,2.74,1.34,2.66],[-79.61,2.60,1.31,2.65]])
    g.face('z',r-.12,n+.24,s-.24,base,high,[[-87.49,2.62,1.36,2.66],[-79.39,2.76,1.29,2.66]])
    g.face('x',-83.41,l+.24,r-.24,base,high,[[-66.50,3.24,0,2.53]],'partition',.18)
    g.solid('sill',-75.40,-71.92,-81.15,-75.92,base,base+.62)
    g.solid('sill',-61.68,-57.63,-90.39,-88.07,base,base+.72)
    const roof=g.solid('roof',l-.37,r+.39,n-.34,s+.36,high,cap)!
    return {id:'yard-workshop',finish:'gray-workshop',base,bounds:rect(l,r,n,s),roof,
      pitch:{h:1.12,a:5.48,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[home,workshop],borders=builder(),edging:CampHallBox[]=[]
  function edge(axis:'x'|'z',line:number,a:number,b:number,top:number){
    const h=(p:number)=>axis==='x'?ground(p,line):ground(line,p)
    const N=Math.ceil((b-a)/4.35)
    for(let i=0;i<N;i++){
      const l=a+(b-a)*i/N,r=a+(b-a)*(i+1)/N
      const hs=[h(l),h((l+r)/2),h(r)],lo=Math.min(...hs)-.09,hi=Math.max(...hs)+top
      const box=axis==='x'?borders.solid('rail',l,r,line-.14,line+.14,lo,hi)
        :borders.solid('rail',line-.14,line+.14,l,r,lo,hi)
      if(box)edging.push(box)
    }
  }
  edge('x',-72.2,-117.17,-109.25,.70)
  edge('x',-72.2,-98.24,-89.14,.68)
  edge('z',-55.27,-76.35,-68.54,.57)
  const courts=[rect(-110.55,-63.05,-80.01,-65.22)]
  const paving=[...courts,rect(-106.97,-101.25,-112.32,-102.86),rect(-106.77,-101.29,-84.21,-73.48),
    rect(-69.45,-63.88,-97.73,-90.89),rect(-69.73,-63.17,-75.33,-66.02),
    rect(-102.01,-66.17,-77.12,-72.81),rect(-88.93,-68.12,-102.16,-98.19)]
  const clearings=[...paving,rect(-116.33,-89.24,-104.66,-82.57),
    rect(-77.42,-55.87,-92.36,-74.03),rect(-118.1,-88.4,-73.12,-71.28),
    rect(-56.14,-54.53,-77.01,-67.93)]
  const waypoints=[[-104,-111],[-104,-79],[-104,-74.5],[-86,-74.5],[-66.5,-70.8],
    [-66.5,-98],[-82,-98],[-89,-107],[-104,-111]].map(([x,z])=>at(x,z))
  const vistaRoute=[[-84,-68],[-81,-28],[-67,12],[-58,38],[-32,54],[-1,60],
    [27,52],[49,55],[68,57]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorPrimorskArea,buildings,edging,courts,paving,clearings,waypoints,vistaRoute,
    entry:waypoints[0],walls:[...buildings.flatMap(b=>b.walls),...borders.walls],
    floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:PrimorskSite|undefined
export function exteriorPrimorsk():PrimorskSite{return site??=buildSite()}
export function exteriorPrimorskArrival(){
  const {entry,buildings}=exteriorPrimorsk(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorPrimorskRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorPrimorsk().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
