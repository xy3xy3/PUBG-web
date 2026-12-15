import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Point,type Bounds,type Door} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

type Pitch=Readonly<{h:number;a:number;c:number}>
export type MyltaPowerBuilding=CampHall&Readonly<{
  id:string; finish:'ribbed-cladding'|'oxide-brick'; bounds:Bounds; base:number; upper?:number
  roof:CampHallBox; pitch?:Pitch; doors:readonly Door[]
}>
export type MyltaPowerTower=Point&Readonly<{radius:number;base:number;height:number;fragment:boolean}>
export type MyltaPowerSite=CampHall&Readonly<{
  centre:Point; bounds:Bounds; buildings:readonly MyltaPowerBuilding[]
  towers:readonly MyltaPowerTower[]
  courts:readonly Bounds[]; paving:readonly Bounds[]; clearings:readonly Bounds[]; waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Mylta Power')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorMyltaPowerArea=rect(-40,40,-67,8)
export const exteriorMyltaPowerFocus=at(-13,-33)

// Architectural shells sit on separate benches; the apron follows the
// original hill. This survey district does not model operating equipment.
function buildSite():MyltaPowerSite{
  const hall=(():MyltaPowerBuilding=>{
    const g=builder(),l=-32,r=-3,n=-61,s=-38
    const base=g.foundation(l,r,n,s),upper=base+3.28,cap=base+6.55,slab=.26
    const ceil=cap-slab
    g.approach('south',s,-23.8,4.4,base)
    g.approach('north',n,-23.8,4.3,base)
    g.approach('east',r,-46.3,3.52,base)

    // Tall openings and spaced upper windows make one large hall, not a
    // stack of rooms. The separate catwalk does not block its lower aisle.
    g.face('x',n+.12,l,r,base,ceil,[
      [-29.18,2.58,1.23,4.29],[-23.8,4.3,0,3.62],[-17.28,3.61,2.18,4.62],[-8.81,4.15,2.19,4.64],
    ])
    g.face('x',s-.12,l,r,base,ceil,[
      [-29.03,2.61,1.22,3.96],[-23.8,4.4,0,3.66],[-17.52,4.24,1.46,4.28],[-9.15,4.81,1.51,4.32],
    ])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[
      [-56.20,3.31,2.02,4.66],[-48.65,4.27,2.19,4.71],[-41.50,2.38,1.04,3.41],
    ])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [-56.55,4.15,2.04,4.69],[-46.3,3.52,0,3.44],[-40.60,2.12,1.35,4.22],
    ])
    for(const x of [-31.65,-26.5,-20.72,-13.76,-5.45]){
      for(const z of [n-.15,s+.15]){
        g.solid('column',x-.115,x+.115,z-.15,z+.15,ground(x,z)-.085,ceil-.055)
      }
    }
    g.solid('sill',-11.35,-5.20,-57.77,-55.38,base,base+.82)
    g.solid('sill',-31.31,-28.92,-49.72,-47.80,base,base+.65)
    const left=-22.60,right=-13.30,back=-54.08,front=-51.52
    g.run(left,right,back,front,base,upper,'-x')
    g.solid('floor',-30.5,-4.5,-58.7,-54.35,upper-slab,upper)
    g.solid('floor',-25.72,left,-54.35,-50.86,upper-slab,upper)
    for(const [x,z] of [[-29.68,-58.41],[-19.32,-58.41],[-8.69,-58.41],[-5.28,-54.68],[-25.39,-51.16]]){
      g.solid('column',x-.125,x+.125,z-.125,z+.125,base,upper-slab)
    }

    const southRail=-54.42
    for(const [q,t] of [[-30.5,-25.72],[left,-4.5]])
      g.face('x',southRail,q,t,upper,upper+1.0,[],'rail',.14)
    g.face('x',-58.63,-30.50,-4.50,upper,upper+1.0,[],'rail',.14)
    for(const x of [-30.43,-4.57])
      g.face('z',x,-58.56,-54.49,upper,upper+1.0,[],'rail',.14)
    g.face('z',-25.65,-54.35,-51.00,upper,upper+.98,[],'rail',.14)
    g.face('z',left-.07,-51.52,-51.00,upper,upper+.98,[],'rail',.14)
    g.face('x',-50.93,-25.72,left,upper,upper+.98,[],'rail',.14)
    const roof=g.solid('roof',l-.44,r+.42,n-.43,s+.46,ceil,cap)!
    const {floors,walls,stairs,doors}=g
    return {id:'ridge-hall',finish:'ribbed-cladding',walls,floors,stairs,doors,entry:doors[0].entry,base,upper,
      bounds:rect(l,r,n,s),roof,pitch:{h:2.3,a:8.3,c:0}}
  })()

  const annex=(():MyltaPowerBuilding=>{
    const g=builder(),l=6,r=24,n=-45,s=-26
    const base=g.foundation(l,r,n,s),cap=base+3.66,ceil=cap-.24
    g.approach('west',l,-34.40,2.95,base)
    g.approach('east',r,-34.40,2.68,base)
    g.face('x',n+.12,l,r,base,ceil,[[10.18,2.56,1.18],[15.63,2.94,1.22],[20.75,3.18,1.17]])
    g.face('x',s-.12,l,r,base,ceil,[[9.85,2.44,1.1],[16.36,3.75,1.16],[21.28,2.67,1.18]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[-41.06,2.39,1.18],[-34.40,2.95],[-29.07,2.36,1.12]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[[-40.83,2.56,1.25],[-34.40,2.68],[-29.13,2.55,1.18]])
    g.face('z',15.86,n+.24,s-.24,base,ceil,[[-40.26,2.44],[-34.40,2.75]],'partition',.20)
    g.solid('sill',6.43,10.53,-29.21,-26.69,base,base+.72)
    g.solid('sill',18.54,23.19,-44.48,-42.37,base,base+.79)
    const roof=g.solid('roof',l-.27,r+.27,n-.25,s+.25,ceil,cap)!
    g.face('x',n-.125,l-.10,r+.10,cap,cap+.27,[],'sill',.15)
    g.face('z',r+.10,n-.05,s+.14,cap,cap+.27,[],'sill',.15)
    for(const x of [17.79,20.88])g.solid('sill',x-.62,x+.62,-42.15,-40.51,cap,cap+.39)
    const {floors,walls,stairs,doors}=g
    return {id:'maintenance-annex',finish:'oxide-brick',walls,floors,stairs,doors,entry:doors[0].entry,base,
      bounds:rect(l,r,n,s),roof}
  })()

  const buildings=[hall,annex],obstacles=builder()
  // Two closed, decorative silhouettes behind the walk. The inscribed
  // bands share their visible base radius and don't intrude on the alleys.
  const towers=[{x:23,z:-57,radius:8,height:18.2,fragment:false},
    {x:7,z:-58,radius:5.7,height:7.4,fragment:true}].map(({x,z,radius,height,fragment}):MyltaPowerTower=>{
    let bottom=Infinity,crest=-Infinity
    const cells=Math.ceil(radius*8)
    for(let i=0;i<=cells;i++)for(let j=0;j<=cells;j++){
      const a=radius*(2*i/cells-1),b=radius*(2*j/cells-1)
      if(Math.hypot(a,b)>radius)continue
      const y=ground(x+a,z+b)
      bottom=Math.min(bottom,y)
      crest=Math.max(crest,y)
    }
    const base=crest+.12,pedestal=base+1.20,limit=radius*.985
    for(let i=0;i<9;i++){
      const l=limit*(2*i/9-1),r=limit*(2*(i+1)/9-1)
      const span=Math.sqrt(radius*radius-Math.max(l*l,r*r))
      obstacles.solid('column',x+l,x+r,z-span,z+span,bottom-.18,pedestal)
    }
    // Bound the centre where flights settle, without an invisible outer
    // solid staying at the full base width up to the narrower cap.
    const core=radius*.32
    obstacles.solid('column',x-core,x+core,z-core,z+core,pedestal,base+height)
    return {...at(x,z),radius,base,height,fragment}
  })
  const courts=[rect(-27.75,27.25,-32.8,-14.5)]
  const paving=[rect(-27.1,-20.35,-39.2,-16.0),rect(-28,-19.4,-65.8,-60.75),
    rect(-3.8,3.04,-50.1,-42.22),rect(-.8,4.75,-47.2,-31.65),rect(2.30,8.25,-37.10,-32.2),
    rect(23.8,30.1,-37.05,-32.32),rect(24.25,29.9,-32.5,-18.76),rect(12.4,24.8,-17.35,-1.2),...courts]
  const towerClearings=towers.map(({x,z,radius})=>({x,z,w:(radius+.85)*2,d:(radius+.85)*2}))
  const clearings=[...paving,rect(-33.55,2.05,-64,-35.88),rect(5.27,25.27,-45.92,-24.31),...towerClearings]
  const waypoints=[[-21.7,-19],[-17.1,-18],[2,-16],[13,-14],[22,-4],[-20,-21],[-22,-32]]
    .map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorMyltaPowerArea,buildings,towers,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...buildings.flatMap(b=>b.walls),...obstacles.walls],floors:buildings.flatMap(b=>b.floors),stairs:buildings.flatMap(b=>b.stairs)}
}

let site:MyltaPowerSite|undefined
export function exteriorMyltaPower():MyltaPowerSite{return site??=buildSite()}
export function exteriorMyltaPowerArrival(){
  const {entry,buildings}=exteriorMyltaPower(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorMyltaPowerRoofHeight(b:CampHallBox,x:number,z:number){
  const building=exteriorMyltaPower().buildings.find(r=>r.roof===b)
  if(!building?.pitch)return
  const {h,a,c}=building.pitch,w=b.w*.5,d=b.d*.5
  return b.y+b.h*.5+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
