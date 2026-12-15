import {highlandRelief,tidalShelf} from './islandRelief.js'
import {buildMonsoonWild,insideMonsoonWild} from './monsoonWild.js'
import {buildMonsoonMinor,insideMonsoonMinor,monsoonMinorSites} from './monsoonMinor.js'
import {buildBhan} from './monsoonBhan.js'
import {buildSouth,buildDocks,insideSouth} from './monsoonSouth.js'
import {buildEast} from './monsoonEast.js'
import {buildWest} from './monsoonWest.js'
import {buildNorth} from './monsoonNorth.js'
import {monsoonSiteNames} from './monsoonReference.js'
import {buildCave,caveLabel,insideCave} from './monsoonCave.js'
import type {MonsoonLayout} from './monsoonLayout.js'
import {buildBootcamp} from './monsoonBootcamp.js'
import {buildParadise} from './resort.js'
import {buildPaiNan,insidePaiNan} from './monsoonPaiNan.js'
import {buildQuarry,inQuarry,quarryLabel,quarryTrackDistance} from './monsoonQuarry.js'
import {docksPad,sanhokSites,sanhokBridges,sanhokGround,sanhokRoadDistance} from './sanhok.js'
export {sanhokRoads,sanhokBridges,sanhokBoatSpawns,sanhokGliderSpawn,sanhokBikeSpawns} from './sanhok.js'
import {coastRelief,districtRoad,erangelBridges,gradeBanks} from './erangelTerrain.js'
export {erangelBridges} from './erangelTerrain.js'
import {additionalSites,buildNewDistricts} from './erangelPlaces.js'
import {indoorRange} from './indoorRange.js'
import {buildDuelHall} from './duelHall.js'
import {islandScale} from './islandScale.js'
import type {MapId, World, Point, Box} from './types.js'

// Level pads blend into ridges over 24 m. Both rendering and collision sample this height field.
type Site = Point & {name:string; elevation:number; radius:number}
const sites:Site[] = [
  {name:'Relay City',x:0,z:0,elevation:14,radius:64},
  {name:'Fen Station',x:-245,z:0,elevation:8,radius:40},
  {name:'Cinder Port',x:296,z:0,elevation:6,radius:43},
  {name:'Crown Camp',x:0,z:-273,elevation:18,radius:44},
  {name:'Slipway',x:0,z:276,elevation:7,radius:44},
  {name:'North Array',x:179,z:-199,elevation:24,radius:47},
  {name:'Haven',x:-190,z:-188,elevation:16,radius:42},
  {name:'West Yard',x:-209,z:177,elevation:10,radius:44},
  {name:'Drift',x:212,z:168,elevation:8,radius:45}
]

const pads=[...sites,...additionalSites]
const {abs, sin,cos,sqrt,min,max}=Math
// Keep the solid deck separate from the seabed: swimming, shadows, sight
// lines and the terrain mesh still need the valley below the road.
export const inletBridge={x:129,z:168,y:8,length:72,width:10} as const
const driftJunction=212
// Clockwise from Cinder Port. The bypass follows the high side of the
// shoreline, clear of the building pads, with cuttings through the ridges.
export const beltProfile=[
  [342,6],[317,8],[320,8],[302,7],
  [325,7],[316,10],[326,10],[301,10],
  [292,8],[304,16],[319,16],[308,21],
  [326,18],[305,23],[322,24],[312,12]
] as const
const sectors=beltProfile.length
function sector(angle:number) {
  const a=angle*sectors/(Math.PI*2)
  return a<0?a+sectors:a
}
function belt(t:number,column:0|1) {
  const i=Math.floor(t)
  const a=beltProfile[i%sectors][column]
  return a+(beltProfile[(i+1)%sectors][column]-a)*fade(t-i)
}
// The mainland loop bends inland at the strait. Ease into the coast road
// before the next district; straighten the western bend on the river deck.
export function beltRadius(angle:number){
  const r=belt(sector(angle),0),sn=sin(angle),cs=cos(angle)
  if(sn>0){
    // Intersect the direction with the south-shore straight or one of
    // its two round corners. The straight crosses the yards on their axes.
    const west=cs<0,c=abs(cs),a=west?243:253,b=west?124:90,k=west?53:78
    if(sn*a>=c*(b+k))return (168+9*fade(-cs*1.7))/sn
    if(sn*(a+k)<=c*b){
      const end=west?292:342
      return (end+(a+k-end)*fade(sn*(a+k)/(c*b)))/c
    }
    const projection=a*c+b*sn
    return projection+sqrt(projection**2-a*a-b*b+k*k)
  }
  if(cs<-.73&&sn<0){
    const across=-286/cs
    const lock=fade(-sn/.19)*fade((.68+sn)/.24)
    return r+(across-r)*lock
  }
  return r
}
// z, start x, end x and road elevation. Each lane ends at the bypass.
export const localRoads=[
  [-188,-252,-190,16],[-199,179,251,24],[177,-260,-209,10],[inletBridge.z,0,270,8]
] as const
export function roadHeight(mode:MapId,x:number,z:number) {
  if(mode==='sanhok'){
    for(const b of sanhokBridges){
      const dx=abs(x-b.x),dz=abs(z-b.z)
      if((b.axis==='x'?dx:dz)<=b.length/2&&(b.axis==='x'?dz:dx)<=b.width/2)return b.y
    }
    return sanhokGround(x,z)
  }
  if(mode==='br')for(const span of erangelBridges)
    if(abs(x-span.x)<=span.width/2&&abs(z-span.z)<=span.length/2)return span.y
  const b=inletBridge
  return mode==='br' && abs(x-b.x)<=b.length/2 && abs(z-b.z)<=b.width/2 ? b.y : ground(mode,x,z)
}
function fade(t:number) {
  return t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t)
}
// The original circuit stays inside the expanded coast. The square map
// bounds include the water north and south of the 480 × 360 m island pad.
const squared=(dx:number,dz:number)=>dx*dx+dz*dz
function roundedRect(x:number,z:number,w:number,d:number,r:number){
  const dx=abs(x)-w+r,dz=abs(z)-d+r
  return (dx>0&&dz>0?Math.hypot(dx,dz):max(dx,dz))-r
}

// Keep lane labels, respawn anchors and the two firing lines on the same data.
export const trainingRanges=[
  {pad:{name:'Long Range',x:62,z:18},lanes:[[48,25],[55,50],[64,75],[74,100]]},
  {pad:{name:'Coastal Range',x:-165,z:150},lanes:[[-177,150],[-165,200],[-153,300]]}
] as const
export function roadDistance(mode:MapId,x:number,z:number) {
  if(mode==='sanhok')return min(sanhokRoadDistance(x,z),quarryTrackDistance(x,z))
  if (mode==='foundry') return min(abs(z+17),abs(z-17),abs(abs(x)-41),abs(x))
  if (mode==='training'){
    // The tactical chart samples this 960² times. Compare squared distances
    // to all segments before taking one square root of the closest result.
    const ring=roundedRect(x,z,96,96,22)
    return sqrt(min(
      ring*ring,
      squared(x+9,max(0,abs(z)-40)),        // central street between the two basins
      squared(x+83,max(0,-94-z,z-31)),      // slalom to the northwest bend
      squared(z-31,max(0,-132-x,x-166)),    // runway extended into access roads
      squared(x+132,max(0,31-z,z-155)),
      squared(z-155,max(0,-165-x,x+132)),
      squared(x-115,max(0,-80-z,z-31)),
      squared(z+80,max(0,115-x,x-145))
    ))
  }
  if (mode==='tdm') return min(abs(z),abs(z-25),abs(z+25))
  const r=sqrt(x*x+z*z)
  const bypass=abs(r-beltRadius(Math.atan2(z,x)))
  let d=min(bypass,max(0,r-345)+min(abs(x),abs(z)))
  for(const [lane,l,r] of localRoads)d=min(d,abs(z-lane)+max(0,l-x,x-r))
  return min(d,districtRoad(x,z))
}

export function ground(mode:MapId,x:number,z:number) {
  if(mode==='sanhok')return sanhokGround(x,z)
  if(mode==='foundry') {
    // Two broad graded approaches link the generator deck and lower cooling yard.
    const terrace=4.5+4.5*fade((-z-11)/11)-2*fade((z-11)/11)
    const ridge=fade((max(abs(x),abs(z))-48)/20)
    return terrace+ridge*(8+3*sin(x*.18)*cos(z*.16)+1.5*cos(x*.4+z*.31))
  }
  if(mode==='training'){
    const coast=fade(roundedRect(x,z,220,160,22)/20)
    // Two sheltered basins retain the old launch beaches. The southern lip
    // stays flat up to the transfer pad and is deep enough for a raft beyond it.
    const shore=z>0?fade((z-48.5)/11.5):fade((-z-43)/21)
    const basin=shore*fade((40-abs(x))/16)*fade((90-abs(z))/14)
    // Rollers only along the east straight, not across the long lanes.
    const hills=fade((12-abs(x-96))/7)*(3.2*fade(1-abs(z+21)/21)+2*fade(1-abs(z-12)/12))
    // A low cycling berm separates the vaults and the long lanes without
    // raising either approach or the runway.
    const berm=1.1*fade(1-abs(x-33)/6.5)*fade(1-abs(z-16)/9.5)
    return 3.5+hills+berm-8.5*(coast+basin)
  }
  const r2=x*x+z*z
  if (mode!=='br') {
    const t=(sqrt(r2)-53)/23
    return 3.5-fade(t)*8 + fade(t*2)*.55*cos(x*.31)*sin(z*.54)
  }
  for (const s of pads) {
    if (abs(x-s.x)<s.radius && abs(z-s.z)<s.radius && (x-s.x)**2+(z-s.z)**2<s.radius*s.radius) return s.elevation
  }
  if (abs(x)>442||abs(z)>442)return -9
  const noise=sin(x*.08-z*.065)*cos(z*.077)+.26*cos(x*.2+z*.13)+.12*sin(z*.43-x*.31)
  let y=highlandRelief(x,z)
  // A fjord winds from the south shore to the inland basin.
  if (z>10 && x>45 && x<195) {
    const shore=abs(x-122-19*sin(z*.043))
    const depth=fade((z-10)/58)*fade((61-shore)/49)
    y+=( -4-y)*depth
  }
  y=tidalShelf(x,z,y,noise)
  const r=sqrt(r2)
  // The south island and the western freight quay extend beyond the old
  // round shoreline. Grade approaches before cutting the waterways.
  y=districtRoad(x,z,y)
  if(r>131 && r<366) {
    const angle=Math.atan2(z,x),t=sector(angle)
    const verge=abs(r-beltRadius(angle))
    // Hold the north-east turnout level until clear of the Array junction.
    let height=belt(t>14&&t<15?14+max(0,(t-14.4)/.6):t,1)
    height+=(8+2*fade(-x/146)-height)*fade((z-87)/50)
    if(t>8&&t<9.7)height+=(8+4*fade((-z-40)/30)-height)*fade((9.7-t)/.37)
    y+=(height-y)*fade((34-verge)/29)*fade((366-r)/12)
  }
  if(min(abs(x),abs(z))<16 && r<352) {
    const eastWest=abs(x)>abs(z)
    const target=eastWest?(x>0?6:8):z>0?7:18
    const grade=14+(target-14)*fade((r-64)/(z>0&&!eastWest?95:152))
    y+=(grade-y)*fade((16-min(abs(x),abs(z)))/11)*fade((352-r)/7)
  }
  for(const [lane,left,right,level] of localRoads){
    if(abs(z-lane)>=16||x<left-12||x>right+12)continue
    y+=(level-y)*fade((16-abs(z-lane))/11)*fade((12-max(0,left-x,x-right))/12)
  }
  y=coastRelief(x,z,y,noise)
  // Overlapping approaches must converge to the exact level of the nearer
  // pad. Sequential lerps can otherwise make a step at the early-out edge.
  let weight=0,levels=0,blend=0
  for(const s of pads){
    const dx=x-s.x,dz=z-s.z,margin=s.z>250?18:24,reach=s.radius+margin
    if(abs(dx)>=reach||abs(dz)>=reach)continue
    const t=fade((reach-sqrt(dx*dx+dz*dz))/margin)
    if(!t)continue
    const w=t/(1.000001-t)
    weight+=w
    levels+=w*s.elevation
    blend=max(blend,t)
  }
  if(weight)y+=(levels/weight-y)*blend
  const b=inletBridge
  const verge=abs(z-b.z)
  if(verge<21 && x>-16 && x<driftJunction) {
    const inland=abs(x-b.x)-b.length/2
    const grading=fade((21-verge)/14)*fade((x+16)/16)
    // Firm banks run a short distance under each end to meet the deck
    // even on coarse terrain meshes. The middle channel stays navigable.
    const bed=b.y-(b.y+4)*fade((-inland-2)/13)
    y+=(bed-y)*grading
  }
  return gradeBanks(x,z,y)
}

// Only elevated, ungraded BR terrain is editable. The whole footprint
// must be clear of town pads, the shoreline and the road carriageway.
export function mountainSite(x:number,z:number,radius:number,mode:MapId='br'){
  const towns=mode==='sanhok'?sanhokSites:pads
  return x*x+z*z<(345-radius)**2 && ground(mode,x,z)>=20 &&
    roadDistance(mode,x,z)>radius*1.5+7 &&
    !towns.some(s=>(x-s.x)**2+(z-s.z)**2<(s.radius+radius+3)**2)
}

const cache = new Map<MapId,World>()
// The opening is measured from the physical sill up to the lintel. These
// profiles are shared by map solids, the visual reveal and traversal.
const ledge=.77, privacy=1.30, standard=.93
const lintel=(sill:number)=>sill===ledge?2.80:sill===privacy?2.70:2.60
export const windowOpening=(sill:Pick<Box,'h'>)=>lintel(sill.h)-sill.h
export const standingSill=(b:Box)=>b.kind==='sill' && b.h===ledge
type Style = 'depot'|'lodge'|'station'|'store'|'barracks'|'works'
export type Building = Point & {
  y:number; w:number; d:number; h:number; levels:number; front:number; style:Style; seed:number; parts:Box[]
  home?:'cottage'|'townhouse'|'warehouse'
}
const plans = new Map<MapId,Building[]>()
export function architecture(mode:MapId) {
  world(mode)
  return plans.get(mode)!
}

export function world(mode:MapId):World {
  const ready=cache.get(mode)
  if (ready) return ready
  const island=mode==='br'||mode==='sanhok'
  const radius=island ? islandScale(mode).radius : mode==='training' ? 240 : 60
  const map:World={radius,boxes:[],loot:[],spawns:[],vehicles:[],places:[]}
  const {boxes,spawns,loot,vehicles}=map
  const buildings:Building[]=[]
  const finishRoofs:(()=>void)[]=[]
  plans.set(mode,buildings)
  let seed=2302
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function box(kind:string,x:number,z:number,w:number,d:number,h:number,elev=0) {
    boxes.push({kind,x,z,y:ground(mode,x,z)+elev,w,d,h,id:String(boxes.length)})
  }
  function crate(x:number,z:number,h=1.24) {
    box('crate',x,z,1.65,1.45,h)
  }
  function building(x:number,z:number,w:number,d:number,front:number,style:Style=w>12?'depot':'store',levels=1) {
    const industrial=style==='depot'||style==='works'
    const h=industrial?5.1:3.5
    const y=ground(mode,x,z)
    const parts:Box[]=[]
    const site:Building={x,z,w,d,front,y,h,levels,style,parts,seed:buildings.length*7919+23}
    if(island) site.home=industrial?'warehouse':levels===1?'cottage':'townhouse'
    buildings.push(site)
    function add(kind:string,u:number,v:number,width:number,depth:number,height:number,base=0) {
      const b={kind,x:x+u,z:z+front*v,y:y+base,w:width,d:depth,h:height,id:String(boxes.length)}
      boxes.push(b)
      parts.push(b)
    }
    function windowAt(u:number,v:number,width:number,base:number,low:boolean,side=false) {
      const sill=!site.home?standard:low?ledge:privacy
      const depth=sill===ledge?.46:.30, top=lintel(sill)
      add('sill',u,v,side?depth:width,side?width:depth,sill,base)
      add('wall',u,v,side?.3:width,side?width:.3,h-top,base+top)
    }
    // Only the holes are traversable. Every solid surface, including the treads,
    // has one source of truth for rendering, movement, visibility and projectiles.
    for(let level=0;level<levels;level++) {
      const base=level*h
      const span=industrial?4:1.9
      const panel=(w-span)/2
      for(const side of [-1,1]) {
        const ratio=site.home==='warehouse'?.72:site.home==='townhouse'?.50:.62
        const u=side*(w+span)/4, glass=panel*ratio
        const edge=(panel-glass)/2
        for (const sign of [-1,1]) add('wall',u+sign*(glass+edge)/2,d/2,edge,.3,h,base)
        windowAt(u,d/2,glass,base,side>0)
        const dx=side*(w-.3)/2
        for(const sign of [-1,1]) add('wall',dx,sign*(d+2.5)/4,.3,(d-3.1)/2,h,base)
        // Each residential floor pairs a low side opening with a high one.
        windowAt(dx,0,2.8,base,side<0&&!industrial,true)
      }
      if (!level) {
        add('door',0,d/2,span,.22,2.5)
        add('wall',0,d/2,span,.3,h-2.5,2.5)
      } else add('wall',0,d/2,span,.3,h,base)
      if(levels===1) {
        for (const side of [-1,1]) add('wall',side*(w+3.6)/4,-d/2,(w-3.6)/2,.3,h)
        windowAt(0,-d/2,3.6,0,industrial)
      } else add('wall',0,-d/2,w,.3,h,base)
      if (level>0) {
        add('deck',0,1.25,w-.6,d-2.8,.17,base-.17)
        for (const side of [-1,1]) add('deck',side*(w+5.4)/4,-d/2+1.25,(w-6.6)/2,2.5,.17,base-.17)
        add('desk',-w/2+1.25,1.65,1.6,.78,.85,base)
        add('lockers',w/2-.75,2.3,.8,1.8,2.1,base)
      }
      if(level<levels-1) {
        for(let n=0;n<14;n++) {
          const step=(n+1)*.25
          add('step',-3+(n+.5)*6/14,-d/2+1.3,6/14,2.2,.22,base+step-.22)
        }
      }
    }
    add('roof',0,0,w+.7,d+1,.32,levels*h)
    if(site.home==='cottage'||(site.home==='townhouse'&&levels===2)) {
      // Stepped solids support landings and foot travel up both sides of
      // the pitch. Reuse the former rooftop unit's index on two-storey
      // sites, then append extra solids to preserve every existing door ID.
      const rise=levels===1?.14:.18
      const layer=(i:number)=>add('roofSlope',0,0,w+.7,d+1-(d+.6)*i/8,rise,levels*h+.32+i*rise)
      if(levels===2)layer(0)
      finishRoofs.push(()=>{for(let i=levels===2?1:0;i<9;i++)layer(i)})
    } else if (industrial || levels>1) add('plant',w*.28,1.15,2.2,1.52,1.1,levels*h+.32)
    add('lockers',-w/2+.83,d/2-1.47,.84,1.9,2.05)
    if (industrial) {
      add('cargo',w*.28,-1,2.4,5.6,2.35)
      add('desk',-w*.28,-1,2.15,.82,.95)
      add('crate',-w*.34,-d*.31,1.65,1.45,1.1)
    } else {
      add(style==='lodge'||style==='barracks'?'bunk':'counter',-w*.26,1.25,2.1,.92,style==='barracks'?1.8:1.04)
      // Keep the approach to the new high opening free from both sides.
      add('desk',w/2-.92,site.home?-2.10:-.58,1.16,1.8,.8)
    }
    loot.push({x,z},{x:x+w/2-1.5,z:z+front*(d/2-1.3)},{x:x-2,z:z-front*(d/2-(levels===1?1.3:3.15))})
  }
  if(mode==='br') {
    map.places=sites.map(({x,z,name})=>({x,z,name}))
    const b=inletBridge
    const support=(kind:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      boxes.push({kind,x,y,z,w,h,d,id:String(boxes.length)})
    }
    support('bridge',b.x,b.y-.8,b.z,b.length,.8,b.width)
    for(const side of [-1,1]){
      const x=b.x+side*b.length/4
      support('parapet',b.x,b.y,b.z+side*(b.width/2-.16),b.length,1.1,.32)
      support('pier',x,-6,b.z,1.65,b.y+6-.8,b.width-1)
      for(const edge of [-1,1])support('pylon',x,b.y,b.z+edge*(b.width/2-.5),1.25,16,1)
    }
    for(const {x,z,name} of sites){
      const city=name==='Relay City', base=name==='Crown Camp'||name==='North Array'
      const port=name==='Cinder Port'||name==='Slipway'
      for (const dx of [-1,1]) {
        for (const dz of [-1,1]) {
          const hangar=dx===1 && dz===-1 || (port && dx===-1 && dz===1)
          if(hangar) building(x+dx*17,z+dz*15,17,14,-dz,port?'works':'depot')
          else {
            const style=base?(dx<0?'barracks':'station'):dz<0?'lodge':dx===1?'store':'station'
            const levels=city?(dx<0?3:2):style==='station'?2:1
            building(x+dx*(city?19:17),z+dz*15,levels>1?14:11,levels>1?11:9,-dz,style,levels)
          }
          if (city) {
            building(dx*43,dz*14,14,12,-dz,dz>0?'barracks':'station',dx>0?4:2)
            building(dx*15,dz*38,16,13,-dz,dx===dz?'store':'lodge',dx===dz?2:3)
            building(dx*36,dz*36,14,12,-dz,dz>0?'works':'depot')
          }
          crate(x+dx*8,z+dz*9.5)
          loot.push({x:x+dx*10,z:z+dz*7.5})
          box('fence',x+dx*16,z+dz*26,17,.28,1.15)
        }
        box('cargo',x+dx*31,z+dx*8,2.6,6,2.55)
        crate(x+dx*29,z+dx*7)
        if (!city && (base || port || dx===1)) {
          building(x+dx*31,z-dx*12,10,9,dx,base?'station':port?'store':'lodge')
        }
        spawns.push({x:x+dx*10,z})
      }
      vehicles.push({x:x-5,z:z+9})
    }
    // Keep the existing settlement door IDs stable.
    for(const {x,z,y,width,length} of erangelBridges){
      support('bridge',x,y-.8,z,width,.8,length)
      for(const side of [-1,1]){
        support('parapet',x+side*(width/2-.16),y,z,.32,1.1,length)
        support('pier',x,-8,z+side*length*.28,width-1,y+8-.8,1.5)
      }
    }
    map.landmarks=additionalSites.map(({x,z,name})=>({x,z,name}))
    buildNewDistricts({box,building,loot:(x,z)=>{loot.push({x,z})}})
  } else if(mode==='sanhok'){
    map.places=sanhokSites.map(({x,z,name})=>({x,z,name:monsoonSiteNames[name]??name}))
    // These are visual map labels, separate from the authoritative district/circle list.
    map.landmarks=[{x:-110,z:90,name:'Pai Nan'},{...quarryLabel,name:'Quarry'},caveLabel,{x:docksPad.x,z:docksPad.z,name:'Docks'},...monsoonMinorSites]
    const part=(kind:string,x:number,y:number,z:number,w:number,h:number,d:number)=>
      boxes.push({kind,x,y,z,w,h,d,id:String(boxes.length)})
    const landmark:MonsoonLayout={box,part,building,loot:(x,z)=>{loot.push({x,z})},
      spawn:(x,z)=>{spawns.push({x,z})},vehicle:(x,z)=>{vehicles.push({x,z})}}
    for(const {x,z,y,width,length,axis} of sanhokBridges){
      const span=(kind:string,u:number,h:number,v:number,l:number,t:number,w:number)=>
        axis==='x'?part(kind,x+u,h,z+v,l,t,w):part(kind,x+v,h,z+u,w,t,l)
      span('bridge',0,y-.7,0,length,.7,width)
      for(const side of [-1,1]){
        span('parapet',0,y,side*(width/2-.16),length,1,.32)
        span('pier',side*length*.29,-9,0,1.3,y+9-.7,width-1)
      }
    }
    // Build each district around an open cross street. Preserve clear
    // cardinal approaches for final circles, vehicles and squad drops.
    for(const {x,z,kind,name} of sanhokSites){
      if(buildWest(landmark,name)||buildNorth(landmark,name)||buildSouth(landmark,name)||buildEast(landmark,name))continue
      if(kind==='market'){buildBhan(landmark,x,z);continue}
      if(kind==='camp'){buildBootcamp(landmark);continue}
      if(kind==='resort'){buildParadise(landmark);continue}
      for(const dx of [-1,1])for(const dz of [-1,1]){
        const lot=(u:number,v:number,w:number,d:number,style:Style,levels=1)=>
          building(x+dx*u,z+dz*v,w,d,-dz,style,levels)
        if(kind==='court'){
          lot(23,21,13,11,dx===dz?'station':'lodge',dx===dz?2:1)
          box('fence',x+dx*14,z+dz*12,11,.32,1.8)
          box('fence',x+dx*11,z+dz*20,.32,9,1.25)
          crate(x+dx*32,z+dz*15,1.8)
        }else if(kind==='port'||kind==='mill'){
          if(dx===dz||kind==='mill'&&dx<0)lot(18,16,18,14,'works')
          else lot(18,17,14,11,'station',2)
          box('cargo',x+dx*14,z+dz*27,7,2.4,2.5)
          if(kind==='port')box('cargo',x+dx*31,z+dz*13,2.6,6,2.5)
        }else{
          if(kind==='ridge'&&dx===dz)lot(17,15,14,12,'station',2)
          else lot(dx===dz?16:19,dz<0?17:14,11,9,dz<0?'lodge':'store')
          box('fence',x+dx*19,z+dz*26,13,.3,.95)
        }
        crate(x+dx*8,z+dz*9)
        loot.push({x:x+dx*9.7,z:z+dz*7})
      }
      spawns.push({x:x-8,z},{x:x+8,z})
      vehicles.push({x:x+5,z:z+16})
    }
    buildPaiNan(landmark)
    buildQuarry(landmark)
    buildCave(landmark)
    buildDocks(landmark)
    buildMonsoonMinor(landmark)
    buildMonsoonWild(landmark)
  } else if (mode==='foundry') {
    map.places=[
      {x:0,z:-34,name:'Twin Stacks'}, {x:0,z:0,name:'Gantry'},
      {x:0,z:31,name:'Condensers'}, {x:0,z:43,name:'Turbine Hall'}
    ]
    building(0,43,17,9,-1,'depot')
    box('gantry',0,0,20,3.6,.3,3.2)
    for(const side of [-1,1]){
      for(let i=-2;i<=2;i++) spawns.push({x:46*side,z:i*4})
      // Staggered exits break direct sight lines but leave two clear paths out.
      box('cargo',39*side,0,2.6,9,2.9)
      for(const dir of [-1,1]) {
        box('cargo',34*side,8*dir,2.55,5.8,3.3)
        box('cargo',40*side,9.45*dir,2.45,3.1,2.85)
        box('cargo',29*side,4*dir,5.6,2.45,3.35)
        crate(31.4*side,8*dir)
        box('vat',20*side,7.4*dir,4.8,4.8,5.8)
        box('fence',12*side,8*dir,7,.3,1.35)
        crate(6*side,6.3*dir,1.36)
        loot.push({x:24*side,z:6*dir})
      }
      // The crosswalk is usable above and below, including through the center
      // gaps in both parapets. Each stair has the same rise as a building stair.
      for(let i=0;i<14;i++) box('stair',side*(16.3-.45*(i+.5)),0,.45,3.6,.25*(i+1))
      for(const dir of [-1,1]) {
        box('post',side*7.8,dir*1.45,.45,.45,3.2)
        box('rail',side*5.4,dir*1.69,8.25,.22,1.02,3.5)
      }
      building(23*side,-31,14,11,1,'station',2)
      building(26*side,31,16,11,-1,'works')
      box('stack',6*side,-34,2.75,2.75,27)
      box('vat',10*side,30,4.8,4.8,6)
      box('cargo',10*side,-25,6,2.5,2.55)
      box('cargo',37*side,-29,2.55,7,2.8)
      box('cargo',40*side,29,2.55,7,2.8)
      box('fence',19*side,-42,11,.34,1.45)
      box('fence',29*side,42,11,.34,1.45)
      crate(4*side,-28,1.4)
      crate(5*side,26)
      loot.push({x:6*side,z:29},{x:7*side,z:-30})
    }
  } else if (mode==='tdm') {
    map.places=[{x:0,z:-16,name:'Dispatch'},{x:0,z:18,name:'Depot'}]
    for (const side of [-1,1]){
      for(let i=0;i<5;i++) spawns.push({x:46*side,z:(i-2)*4})
      building(17*side,-16*side,15,11,side)
      building(-13*side,-16*side,11,10,side,'station',2)
      for (const z of [-22,-9,8,19]) {
        box('cargo',side*34,z*side,2.5,6.5,2.5)
        crate(side*36,z*side)
        crate(6*side,side*z,1.45)
        loot.push({x:31*side,z:z*side})
      }
      box('fence',side*38,0,.26,7,1.5)
      box('cargo',side*22,-1*side,6,2.6,2.6)
      crate(side*20,1.2*side)
      box('cargo',side*8,3.8*side,6.1,2.4,2.5)
      box('fence',side*20,29*side,13,.24,1.27)
      crate(side*12,26*side)
      box('cargo',side*6,35*side,9,2.7,2.5)
    }
    crate(0,0,1.3)
  } else {
    // Places are also walkable arrival points, not the centres of props.
    map.places=[
      {x:0,z:22,name:'Range'}, {x:23,z:24,name:'Vaults'}, {x:-23,z:23,name:'Garage'},
      {x:-27,z:35,name:'Airstrip'}, {x:-90,z:31,name:'Circuit'}, {x:-60,z:16,name:'Parkour'},
      {...trainingRanges[0].pad}, {x:0,z:48,name:'Lagoon'}, {x:60,z:65,name:'Drop Zone'},
      {...trainingRanges[1].pad}, {x:0,z:-31.1,name:'Audio House'}, {x:166,z:26,name:'Duel Hall'}
    ]
    spawns.push({x:0,z:22},{x:0,z:-4},{x:-6,z:-14},{x:7,z:-21},{x:-4,z:-24},{x:5,z:-8})
    building(-23,3,16,12,1)
    building(23,-6,11,11,1,'store',2)
    building(0,-36,13,8,1,'station',3)
    for (const side of [-1,1]){
      for(let i=0;i<5;i++) {
        loot.push({x:side*3.4,z:20-i*1.85})
        crate(4.85*side,20-i*1.85,.82)
      }
      box('cargo',13*side,-12,2.5,8,2.6)
      box('fence',7*side,-29,13,.28,1.85)
    }
    for (let i=0;i<4;i++) {
      box('fence',13+i*4,18,.28,8,.88+.42*i)
      crate(14+i*4,8,1+i*.35)
    }
    // A test drive of each class west of the range, clear of the north–south lane.
    for(const x of [-14,-20,-26,-32])vehicles.push({x,z:19})

    // Both courses face north. Keep all old target indices stable, and
    // mark the distance thresholds without placing solids inside any lane.
    for(const {pad,lanes} of trainingRanges){
      const half=20
      for(const [x,distance] of lanes){
        const z=pad.z-distance
        spawns.push({x,z})
        for(const edge of [-half,half])box('cargo',pad.x+edge,z,2.5,5,2.6)
      }
      const furthest=lanes[lanes.length-1][1]
      box('fence',pad.x,pad.z-furthest-4,2*half,.32,2.8)
    }

    // Three parallel obstacle runs: vaults, offset steps and low tunnels.
    for(const [i,h] of [.86,1.24,1.68,2.1].entries())box('fence',-60,10-i*6,5,.28,h)
    for(const [i,h] of [.65,1.25,1.85,2.45,1.85,1.25,.65].entries()){
      box('cargo',-68+(i%2?1:-1),10-i*3.7,2.7,2.6,h)
    }
    for(const [z,clearance] of [[5,1.47],[-7,.88]]){
      for(const side of [-1,1])box('cargo',-52+side*2.1,z,1.45,2.5,clearance)
      box('cargo',-52,z,5.65,2.5,2.4,clearance)
    }
    // Covered lane: operable entrance, solid sides and a continuous backstop.
    // Add this outside the original range so its fixtures do not change.
    const {x:ix,z:iz,name:indoorName}=indoorRange
    const lane:Building={x:ix,z:iz-25.5,w:10,d:54,y:ground(mode,ix,iz),front:1,
      h:4.5,levels:1,style:'depot',parts:[],seed:741}
    function lanePart(kind:string,x:number,z:number,w:number,d:number,h:number,off=0){
      const part={kind,x,z,w,d,h,y:lane.y+off,id:String(boxes.length)}
      lane.parts.push(part)
      boxes.push(part)
    }
    for(const side of [-1,1]){
      lanePart('wall',ix+side*5.05,iz-25.5,.32,54,4.5)
      lanePart('wall',ix+side*3.35,iz+1.2,3.5,.32,4.5)
    }
    lanePart('door',ix,iz+1.2,3.2,.22,2.5)
    lanePart('wall',ix,iz+1.2,3.2,.3,2,2.5)
    lanePart('wall',ix,iz-52,10.4,.46,4.5)
    lanePart('roof',ix,iz-25.5,10.6,54.3,.27,4.5)
    buildings.push(lane)
    map.places.push({x:ix,z:iz,name:indoorName})
    // An optional weaving lane inside the circuit, leaving the outer lap clear.
    for(let i=0;i<7;i++)crate(-83+(i%2?1.3:-1.3),20-i*14,1.15)
    buildDuelHall(box)
  }
  // Keep vegetation away from arena spawns, roads and the level pads.
  const extent=island ? 410 : radius
  const attempts=mode==='sanhok'?4700:mode==='br'?3550:380
  for(let i=0;i<attempts;i++) {
    const x=(rng()*2-1)*extent,z=(rng()*2-1)*extent
    if (ground(mode,x,z)<.7 || roadDistance(mode,x,z)<6) continue
    // Keep the harbour slipway clear beyond the last section of pavement.
    if(mode==='br'&&x>345&&abs(z)<6)continue
    if (island) {
      const towns=mode==='sanhok'?sanhokSites:pads
      if(mode==='sanhok'&&(insideMonsoonWild(x,z)||insideMonsoonMinor(x,z)||insidePaiNan(x,z)||inQuarry(x,z)||insideCave(x,z)||insideSouth(x,z)||Math.hypot(x-docksPad.x,z-docksPad.z)<docksPad.radius+2))continue
      if (towns.some(s=>(s.x-x)**2+(s.z-z)**2<(s.radius+2)**2)) continue
    } else if (mode==='foundry' ? abs(x)<50 && abs(z)<49 :
       mode==='tdm' ? abs(x)<49 && abs(z)<41 :
       (abs(x)<89 && z>-90 && z<40) || (abs(x)<40 && abs(z)<90) ||
       (abs(x-60)<23 && abs(z-65)<23) ||
       (abs(x+165)<27 && abs(z)<160) ||   // coastal lanes
       (abs(x-145)<17 && z<-69 && z>-145) || // indoor range
       (abs(x-166)<36 && abs(z)<40)) continue
    if (boxes.some(b=>abs(b.x-x)<3.2 && abs(b.z-z)<3.2)) continue
    if (rng()<.18) {
      const size=1.5+rng()*3
      box('rock',x,z,size,size*.9,size*.62+.65,-.65)
    } else {
      const width=.42+.55*rng()
      box('pine',x,z,width,width,width*16,-.45)
    }
  }
  // Adjacent buildings can share a side alley narrower than an avatar.
  // Close only those reveals rather than proposing a landing inside a wall.
  for(const site of buildings)if(site.home){
    for(const sill of site.parts){
      if(sill.kind!=='sill'||sill.w>=sill.d)continue
      if(buildings.some(b=>b!==site&&Math.abs(b.x-sill.x)<b.w/2+.15+.64&&
          Math.abs(b.z-sill.z)<(b.d+sill.d)/2&&b.y+b.h*b.levels>sill.y)){
        sill.kind='wall'
        sill.w=.30
        sill.h=lintel(sill.h)
      }
    }
  }
  for(const build of finishRoofs)build()
  // Append after the roof pass and vegetation seed stream: these two
  // neighbourhoods must not renumber a door, roof, tree or pickup.
  if(mode==='br'){
    // North Array: an elevated observation walk across the back lane.
    // Both stair feet are outside the rails. The central footpath runs
    // under the deck between the two yards, even with all doors closed.
    const array=sites.find(s=>s.name==='North Array')!
    const {x}=array,z=array.z-31
    box('gantry',x,z,18,4,.3,2.95)
    for(const side of [-1,1]){
      for(let i=0;i<13;i++)
        box('stair',x+side*(9+(i+.5)*.45),z,.45,4,(13-i)*.25)
      for(const edge of [-1,1]){
        box('post',x+side*7.7,z+edge*1.7,.46,.46,2.95)
        box('rail',x+side*5,z+edge*1.89,7.8,.22,1.05,3.25)
      }
    }

    // Cinder Port: two offset container arches. There is a lateral
    // passage at the bicycle (-24 m) and a clear lane by each warehouse.
    const port=sites.find(s=>s.name==='Cinder Port')!
    for(const side of [-1,1]){
      const x=port.x+side*1.8,z=port.z-(side>0?28:14.5)
      for(const foot of [-1,1])box('cargo',x+foot*2.85,z,2.5,5.7,2.6)
      box('cargo',x,z,8.2,2.5,2.45,2.6)
    }
  }
  cache.set(mode,map)
  return map
}
