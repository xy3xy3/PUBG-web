import {tropicalRelief} from './islandRelief.js'
import {gradeMonsoonWild} from './monsoonWild.js'
import {gradeMonsoonMinor} from './monsoonMinor.js'
import {caveGround} from './monsoonCave.js'
import {gradePaiNan} from './monsoonPaiNan.js'
import {quarryGround} from './monsoonQuarry.js'
import type {Point} from './types.js'

// Monsoon Isle is an original, deterministic 900 m theatre. "sanhok" is
// the layout key, not a downloaded height map. All distances are metres;
// keep Skeld's five-minute flight, circle and simulation scale.
export const sanhokSites=[
  {name:'Bootcamp',   x:   0,z:   0,elevation:10,radius:56,kind:'camp'},
  {name:'Paradise Resort',x: 152,z:-132,elevation:12,radius:49,kind:'resort'},
  {name:'Bell Court',   x:-201,z:  90,elevation:12,radius:47,kind:'court'},
  {name:'Ironwood',     x:-195,z:-179,elevation: 9,radius:38,kind:'ridge'},
  {name:'Salt Pier',    x:-302,z:-111,elevation: 5,radius:40,kind:'port'},
  {name:'Star Falls',   x:   0,z:-254,elevation:12,radius:39,kind:'ridge'},
  {name:'Arrow Point',  x: 205,z:-249,elevation: 6,radius:38,kind:'village'},
  {name:'Tide Gate',    x: 302,z: -43,elevation: 6,radius:39,kind:'village'},
  {name:'Pearl Docks',  x: 249,z: 182,elevation: 5,radius:44,kind:'port'},
  {name:'Reed Bay',     x:  34,z: 277,elevation: 5,radius:38,kind:'village'},
  {name:'Rain Mill',    x:-214,z: 219,elevation: 8,radius:38,kind:'mill'},
  {name:'Shell Market', x: 111,z:  35,elevation:10,radius:39,kind:'market'}
] as const

// Keep the approaches cardinal through each town, with curves between.
// Keep all four road crossings above a navigable bed: grading the coastal
// roads across the river used to dam the western and southern outlets.
export const docksPad={x:249,z:277,elevation:5,radius:44,kind:'port',name:'Docks'} as const
const groundedSites=[...sanhokSites,docksPad]

export const sanhokRoads:ReadonlyArray<ReadonlyArray<readonly [number,number]>>=[
  [[-302,-111],[-302,-165],[-270,-179],[-195,-179],[0,-179]],
  [[0,-254],[72,-254],[117,-236],[162,-249],[205,-249],[254,-249],
    [289,-208],[302,-151],[302,-43],[302,56],[280,98],[249,131],[249,182]],
  [[249,182],[249,277],[199,277],[150,289],[82,277],[34,277],
    [-28,277],[-44,266],[-58,230],[-69,219],[-143,219],[-214,219],[-265,219],[-302,161],[-302,-111]],
  [[-302,90],[-201,90],[0,90],[111,90],[168,90],[206,111],[249,131]],
  [[-201,90],[-201,134],[-214,169],[-214,219]],
  [[0,-254],[0,-179],[0,0],[0,90],[0,148],[34,207],[34,277]],
  [[0,-132],[152,-132],[205,-132],[259,-151],[302,-151]],
  [[152,-132],[152,-66],[111,-11],[111,90]],
  [[0,0],[111,0],[177,0],[247,-43],[302,-43]],
  [[111,90],[111,139],[156,182],[249,182]]
]

export const sanhokBridges=[
  {x:-101,z:-179,y:6,width:10,length:68,axis:'x'},
  {x:-68,z:90,y:6,width:10,length:68,axis:'x'},
  {x:-302,z:5,y:6,width:10,length:60,axis:'z'},
  {x:-102,z:219,y:6,width:10,length:54,axis:'x'}
] as const
export const sanhokBoatSpawns:Point[]=[
  {x:-84,z:-285},{x:-98,z:-110},{x:-60,z:138},{x:-105,z:310},
  {x:-222,z:-39},{x:361,z:38},{x:55,z:374},{x:-377,z:-45},
  {x:322,z:273},{x:335,z:188}
]
// Park beside the eastbound runway, not across through traffic.
export const sanhokGliderSpawn:Point={x:24,z:-128}
export const sanhokBikeSpawns:Point[]=[0,2,6,8].map(i=>({
  x:sanhokSites[i].x-11,z:sanhokSites[i].z-5
}))

const {min,max,abs,sqrt,sin,cos}=Math
const fade=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)
type Lane={x:number;z:number;dx:number;dz:number;inv:number}
// Ground, grass and the tactical map together request well over a million
// samples. Only inspect road segments near the queried 40 m cell.
const cell=(a:number)=>Math.floor(a/40)
const lanes=new Map<number,Lane[]>()
for(const route of sanhokRoads){
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[u,v]=route[i],dx=u-x,dz=v-z
    const lane={x,z,dx,dz,inv:1/(dx*dx+dz*dz)}
    for(let j=cell(min(x,u)-28);j<=cell(max(x,u)+28);j++)
      for(let k=cell(min(z,v)-28);k<=cell(max(z,v)+28);k++){
        const key=j*1024+k
        const near=lanes.get(key)
        if(near)near.push(lane)
        else lanes.set(key,[lane])
      }
  }
}

// Distances saturate outside the verge, where the shader and physics both
// treat terrain as unpaved. The same polyline defines the graded height.
export function sanhokRoadDistance(x:number,z:number){
  const local=lanes.get(cell(x)*1024+cell(z))
  if(!local)return 28
  let best=28*28
  for(const l of local){
    const u=x-l.x,v=z-l.z,t=min(1,max(0,(l.dx*u+l.dz*v)*l.inv))
    best=min(best,(u-l.dx*t)**2+(v-l.dz*t)**2)
  }
  return sqrt(best)
}

// The main river runs north–south and opens into a western tidal branch.
// A varying beach width softens the coast. Interlocking ridge spurs
// give each quarter its own skyline without a tiled noise texture.
export function sanhokGround(x:number,z:number){
  const ax=abs(x),az=abs(z)
  if(ax>430||az>430)return -8
  for(const p of groundedSites){
    if(abs(x-p.x)>=p.radius||abs(z-p.z)>=p.radius||(x-p.x)**2+(z-p.z)**2>=p.radius**2)continue
    // These easements cross the edge of a major pad. Stopping the
    // adjacent grade exactly on the circle used to leave a 2–3 m step.
    if(p.name==='Star Falls'&&x>21||p.name==='Rain Mill'&&x< -243)
      return gradeMonsoonMinor(x,z,p.elevation,sanhokRoadDistance(x,z))
    if(p.name==='Shell Market'&&x>140)return quarryGround(x,z,p.elevation)
    if(p.name==='Arrow Point'&&x<178||p.name==='Rain Mill'&&x> -183)
      return gradeMonsoonWild(x,z,p.elevation,sanhokRoadDistance(x,z))
    return p.elevation
  }
  const coast=353-sqrt(.71*(x*x+z*z)+.29*max(x*x,z*z))
    +13*sin(.035*x+.012*z)+12*cos(.039*z-.014*x)+6*sin(.075*x+.086*z)
  const main=abs(x+90-19*sin(z/71)+11*cos(z/38)-4*sin(z/19))-17
  const branch=abs(z+24-21*sin((x+90)*.022)+9*cos((x+90)*.046))-14
  const shore=min(coast,main,max(x+103,branch))
  const inland=fade((shore+17)/43)
  const road=sanhokRoadDistance(x,z)
  const relief=tropicalRelief(x,z)
  let y=-8+inland*(16+(relief-8)*fade((shore+2)/37))
  // A constant grade at junctions avoids abrupt wheel height changes
  // when the nearest segment switches. Pads blend onto this same grade.
  y+=(6-y)*fade((26-road)/21)
  for(const p of groundedSites){
    // The western bridge abutment is just 22 m from Ironwood's pad.
    const blend=p.name==='Ironwood'?18:31
    const dx=x-p.x,dz=z-p.z,reach=p.radius+blend
    if(abs(dx)<reach&&abs(dz)<reach)y+=(p.elevation-y)*fade((reach-sqrt(dx*dx+dz*dz))/blend)
  }
  for(const b of sanhokBridges){
    const dx=abs(x-b.x),dz=abs(z-b.z)
    const xIn=b.length/2-(b.axis==='x'?dx:dz),verge=b.axis==='x'?dz:dx
    if(xIn<=-10||verge>27)continue
    // Preserve the riverbed below the deck. There is a 3 m overlap so
    // a coarse render mesh and all four wheel contacts meet dry banks.
    const bed=b.y-(b.y+8)*fade((xIn-3)/16)
    y+=(bed-y)*fade((27-verge)/21)*fade((xIn+10)/10)
  }
  y=gradeMonsoonMinor(x,z,caveGround(x,z,quarryGround(x,z,gradePaiNan(x,z,y))),road)
  return gradeMonsoonWild(x,z,y,road)
}
