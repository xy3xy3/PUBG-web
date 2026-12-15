import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type MongnaiHouse=CampHall&Readonly<{
  id:'plank-dwelling'|'lime-dwelling';finish:'farm-timber'|'farm-lime'
  bounds:Bounds;base:number;roof:CampHallBox;pitch:Pitch;doors:readonly Door[]
}>
export type MongnaiPalm=Readonly<{trunk:CampHallBox;height:number;seed:number;row:number}>
export type MongnaiSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly MongnaiHouse[]
  palms:readonly MongnaiPalm[];fences:readonly CampHallBox[]
  courts:readonly Bounds[];paving:readonly Bounds[];clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('sanhok').find(a=>a.name==='Mongnai')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre)
export const exteriorMongnaiArea=rect(-58,40,-85,-18)
export const exteriorMongnaiFocus=at(-9,-48)

// An original small grove on existing ground, not a replacement coastline,
// airstrip, or precise floor plan of any release.
function buildSite():MongnaiSite{
  const west=(():MongnaiHouse=>{
    const g=builder(),l=-24,r=-6,n=-48,s=-34
    const base=g.foundation(l,r,n,s),cap=base+3.13,ceil=cap-.21
    g.approach('south',s,-14,2.78,base)
    g.approach('north',n,-14,2.47,base)
    g.face('x',s-.12,l,r,base,ceil,[
      [-20.29,2.68,1.16,2.57],[-14,2.78],[-9.11,2.36,1.14,2.52],
    ])
    g.face('x',n+.12,l,r,base,ceil,[
      [-19.96,2.71,1.11,2.54],[-14,2.47],[-9.04,2.40,1.15,2.53],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-44.74,2.78,1.21],[-37.21,2.50,1.13]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-45.02,2.57,1.18],[-38.50,2.64,1.14]])
    g.solid('sill',-23.67,-20.10,-37.76,-35.18,base,base+.67)
    g.solid('sill',-10.28,-6.51,-46.76,-45.18,base,base+.58)
    // A shallow front canopy spans the approach, not the walking width.
    const awningLeft=-19.61,awningRight=-8.54,awningEnd=-31.28,above=base+2.45
    g.solid('roof',awningLeft,awningRight,s+.37,awningEnd,above,above+.17)
    for(const x of [-19.28,-8.90])g.solid('column',x-.12,x+.12,-31.70,-31.43,ground(x,-31.60)-.09,above)
    const roof=g.solid('roof',l-.39,r+.39,n-.37,s+.37,ceil,cap)!
    return {id:'plank-dwelling',finish:'farm-timber',bounds:rect(l,r,n,s),base,roof,
      pitch:{h:1.71,a:4.22,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const east=(():MongnaiHouse=>{
    const g=builder(),l=18,r=35,n=-62,s=-46
    const base=g.foundation(l,r,n,s),cap=base+3.02,ceil=cap-.24
    g.approach('south',s,26.60,2.52,base)
    g.approach('north',n,26.60,2.68,base)
    g.face('x',s-.12,l,r,base,ceil,[
      [21.18,2.37,1.21,2.58],[26.60,2.52],[31.80,2.72,1.32,2.60],
    ])
    g.face('x',n+.12,l,r,base,ceil,[
      [21.46,2.41,1.18,2.58],[26.60,2.68],[32.01,2.69,1.30,2.55],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-58.11,2.71,1.12],[-50.27,2.94,1.21]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-58.01,2.54,1.22],[-50.41,2.67,1.19]])
    g.face('x',-54.62,l+.24,r-.24,base,ceil,[[26.60,2.66,0,2.52]],'partition',.18)
    g.solid('sill',18.42,22.62,-61.38,-59.82,base,base+.64)
    g.solid('sill',31.55,34.47,-49.26,-46.90,base,base+.68)
    const roof=g.solid('roof',l-.34,r+.39,n-.37,s+.39,ceil,cap)!
    return {id:'lime-dwelling',finish:'farm-lime',bounds:rect(l,r,n,s),base,roof,
      pitch:{h:1.43,a:2.79,c:0},entry:g.doors[0].entry,doors:g.doors,
      walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const buildings=[west,east],grove=builder()
  const layout=[
    [[-52.31,-77.70,8.27,.38],[-51.91,-68.39,6.97,.32],[-52.55,-58.81,8.62,.41],[-51.60,-49.53,7.51,.36]],
    [[-43.04,-77.37,7.12,.33],[-42.67,-68.55,8.83,.40],[-43.18,-59.05,7.77,.37],[-42.86,-49.82,6.58,.31]],
    [[-32.88,-78.12,7.93,.38],[-32.41,-68.95,8.49,.40],[-33.16,-59.62,6.88,.32],[-32.63,-50.16,7.78,.37]],
    [[-18.31,-77.14,8.71,.42],[-6.71,-77.59,7.32,.36],[6.35,-76.92,8.16,.39]],
  ] as const
  const palms=layout.flatMap((row,rowIndex)=>row.map(([x,z,height,diam],i):MongnaiPalm=>{
    // Thin structural trunk supports and decorative foliage are separate;
    // positions and physical dimensions come from the same data as rendering.
    const radius=diam/2,base=ground(x,z)
    const min=Math.min(base,...[-radius,radius].flatMap(dx=>[-radius,radius].map(dz=>ground(x+dx,z+dz))))
    const trunk=grove.solid('column',x-radius,x+radius,z-radius,z+radius,min-.08,base+height)!
    return {trunk,height,seed:1003+31*rowIndex+7*i,row:rowIndex}
  }))

  const fences:CampHallBox[]=[]
  function fence(axis:'x'|'z',anchor:number,l:number,r:number){
    const n=Math.ceil((r-l)/4.6),thick=.16
    function panel(a:number,b:number){
      let low=Infinity,high=-Infinity
      for(let j=0;j<=8;j++)for(const lateral of [-thick/2,0,thick/2]){
        const u=a+(b-a)*j/8
        const y=axis==='x'?ground(u,anchor+lateral):ground(anchor+lateral,u)
        low=Math.min(low,y);high=Math.max(high,y)
      }
      // Shorter sections step along the steeper verge instead of making
      // a high wall in front of a visible low fence or levelling the earth.
      if(high-low>.20&&b-a>.78){const mid=(a+b)/2;panel(a,mid);panel(mid,b);return}
      const box=axis==='x'?grove.solid('rail',a,b,anchor-thick/2,anchor+thick/2,low-.07,high+.97)
        :grove.solid('rail',anchor-thick/2,anchor+thick/2,a,b,low-.07,high+.97)
      if(box)fences.push(box)
    }
    for(let k=0;k<n;k++)panel(l+(r-l)*k/n,l+(r-l)*(k+1)/n)
  }
  // Wide breaks make farm lanes usable without relocating an old road.
  fence('x',-82.4,-56.4,-26.8);fence('x',-82.4,-21.1,9.5)
  fence('z',-56.3,-81.0,-72.0);fence('z',-56.3,-66.4,-46.8)
  fence('x',-44.1,-55.8,-42.2);fence('x',-44.1,-36.9,-26.9)

  const courts=[rect(-6.10,17.8,-43.8,-33.45)]
  const paving=[...courts,rect(-16.44,-11.58,-34.12,-21.22),rect(-16.04,-11.95,-53.39,-47.90),
    rect(24.03,29.13,-46.13,-40.3),rect(24.23,28.86,-66.53,-61.9),
    rect(-28.73,-26.23,-70.75,-51.24),rect(-29.06,27.94,-70.41,-67.61),
    rect(-6.05,27.12,-43.39,-40.58),
  ]
  // Only local boxes and path strips are cleared in the preview tile.
  const clearings=[...paving,rect(-25.31,-4.96,-49.08,-30.92),rect(16.97,36.19,-63.12,-44.68),
    rect(-56.78,-28.35,-83.26,-43.35),rect(-23.04,9.91,-83.26,-73.04)]
  const waypoints=[
    [-14,-23],[-14,-53],[-28,-53],[-28,-69],[-15,-69],[5,-69],
    [26.6,-69],[26.6,-42],[-4,-42],[-4,-30],[-14,-23],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorMongnaiArea,buildings,palms,fences,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...buildings.flatMap(b=>b.walls),...grove.walls],
    floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:MongnaiSite|undefined
export function exteriorMongnai():MongnaiSite{return site??=buildSite()}
export function exteriorMongnaiArrival(){
  const {entry,buildings}=exteriorMongnai(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorMongnaiRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorMongnai().buildings.find(r=>r.roof===b)
  if(!building)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
