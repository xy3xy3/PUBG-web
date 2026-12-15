import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type SahmeeBuilding=CampHall&Readonly<{
  id:'red-veranda-house'|'plaster-cottage';finish:'red-corrugated'|'ash-plaster'
  base:number;bounds:Bounds;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type SahmeeSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly SahmeeBuilding[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Sahmee')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorSahmeeArea=rect(-134,-69,7,58)
export const exteriorSahmeeFocus=at(-107,32)

// Small original houses on existing dry ground. The red track and porch
// are only local, separate from the present road and the geographic pin.
function buildSite():SahmeeSite{
  const house=(():SahmeeBuilding=>{
    const g=builder(),l=-128,r=-105,n=17,s=34
    const plinth=g.foundation(l,r,n,s),base=plinth+.42,cap=base+3.23,ceil=cap-.22
    g.solid('floor',l,r,n,s,plinth,base)
    const porchL=-127.03,porchR=-106.17,porchN=14.72,deck=.24
    g.solid('floor',porchL,porchR,porchN,n,base-deck,base)
    const front=-120,width=2.94,half=(width+.62)/2,a=front-half,b=front+half
    const end=10.8
    const toe=Math.min(ground(a,end),ground(front,end),ground(b,end))+.025
    g.run(a,b,end,porchN,Math.min(base-.025,toe),base,'z')
    g.doors.push({side:'north',entry:at(front,end-.86),inside:at(front,n+1.18),width})
    g.approach('south',s,front,2.64,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [-125.04,2.51,1.13,2.58],[-120,2.94],[-114.72,2.53,1.15,2.60],[-109.12,2.68,1.10,2.57],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-124.80,2.45,1.10,2.58],[-120,2.64],[-114.54,2.67,1.12,2.61],[-109.13,2.64,1.15,2.59],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[21.07,2.52,1.16],[27.12,2.84,1.17],[31.12,2.31,1.18]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[20.94,2.47,1.17],[26.28,2.86,1.14],[30.83,2.59,1.14]])
    g.face('z',-113.39,n+.24,s-.24,base,ceil,[[21.86,2.47],[29.98,2.56]],'partition',.18)
    g.solid('sill',-126.97,-124.30,30.16,33.38,base,base+.62)
    g.solid('sill',-110.75,-105.73,17.51,19.46,base,base+.68)

    // Full-width shaded plank deck, with a wide break onto the stairs.
    const eave=14.29,soffit=base+2.46
    g.solid('roof',porchL-.17,porchR+.17,eave,n,soffit,soffit+.18)
    for(const x of [-126.63,-123.48,-114.11,-106.62]){
      const z=15.14
      g.solid('column',x-.105,x+.105,z-.107,z+.107,ground(x,z)-.10,base-deck)
      g.solid('column',x-.105,x+.105,z-.107,z+.107,base,soffit)
    }
    const t=.125
    g.face('x',porchN+t/2,porchL,front-half-.18,base,base+.86,[],'rail',t)
    g.face('x',porchN+t/2,front+half+.18,porchR,base,base+.86,[],'rail',t)
    for(const x of [porchL+t/2,porchR-t/2])
      g.face('z',x,porchN+t,n,base,base+.86,[],'rail',t)
    const roof=g.solid('roof',l-.38,r+.38,n-.38,s+.36,ceil,cap)!
    return {id:'red-veranda-house',finish:'red-corrugated',base,bounds:rect(l,r,n,s),roof,
      pitch:{h:1.63,a:5.88,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const cottage=(():SahmeeBuilding=>{
    const g=builder(),l=-94,r=-77,n=33,s=47
    const base=g.foundation(l,r,n,s),cap=base+2.97,ceil=cap-.22
    g.approach('north',n,-85.5,2.74,base)
    g.approach('south',s,-85.5,2.55,base)
    g.face('x',n+.12,l,r,base,ceil,[[-91.24,2.58,1.14],[-85.5,2.74],[-80.08,2.51,1.22]])
    g.face('x',s-.12,l,r,base,ceil,[[-91.08,2.52,1.23],[-85.5,2.55],[-80.16,2.58,1.23]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[36.83,2.58,1.22],[43.24,2.53,1.16]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[36.83,2.49,1.20],[43.24,2.55,1.19]])
    g.face('x',40.27,l+.24,r-.24,base,ceil,[[-85.5,2.83,0,2.54]],'partition',.19)
    g.solid('sill',-93.26,-90.38,44.18,46.39,base,base+.66)
    g.solid('sill',-81.00,-77.57,33.62,35.67,base,base+.71)
    const roof=g.solid('roof',l-.33,r+.35,n-.36,s+.37,ceil,cap)!
    return {id:'plaster-cottage',finish:'ash-plaster',base,bounds:rect(l,r,n,s),roof,
      pitch:{h:1.32,a:3.86,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[house,cottage]
  const courts=[rect(-123.81,-96.08,39.23,54.14),rect(-99.99,-80.12,47.12,55.2)]
  const paving=[...courts,rect(-122.82,-117.30,8.14,17.18),rect(-122.60,-117.31,33.75,42.34),
    rect(-88.26,-82.70,27.19,33.18),rect(-88.31,-82.40,46.88,54.09),
    rect(-105.67,-100.01,16.0,46.0),rect(-75.44,-70.55,32.15,52.74),
  ]
  const clearings=[...paving,rect(-129.39,-104.09,13.76,35.41),rect(-95.27,-75.67,31.53,48.31)]
  const waypoints=[[-120,8.8],[-120,40.3],[-101,40.3],[-101,52],[-85.5,52],[-85.5,25.93],
    [-102,25.93],[-102,8.8],[-120,8.8]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorSahmeeArea,buildings,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:SahmeeSite|undefined
export function exteriorSahmee():SahmeeSite{return site??=buildSite()}
export function exteriorSahmeeArrival(){
  const {entry,buildings}=exteriorSahmee(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorSahmeeRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorSahmee().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
