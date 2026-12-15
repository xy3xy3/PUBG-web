import {southShore} from './islandRelief.js'

// Original compact coastal relief. Coordinates use the same 900 m square as
// the host, chart and saved 'br' games; +z points south. The road network is
// authored independently of the procedural height field, not a bitmap mask.
const {abs,min,max,floor,sin,cos,sqrt}=Math
const fade=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)

// The north river has three crossings. Only the two southern crossings
// lead onto the island. Each is a real deck with open water underneath.
export const erangelBridges=[
  {x:-286,z:-102,y:12,length:56,width:10},
  {x:-190,z:-110,y:16,length:54,width:10},
  {x:0,z:-111,y:15,length:54,width:10},
  {x:0,z:206,y:7,length:56,width:10},
  {x:212,z:240,y:8,length:56,width:10}
] as const

// Authored junctions [east, south, road grade]. Straight segments through
// the settlements leave both sides of each lane accessible on foot.
type Knot=readonly [number,number,number]
const arteries:Knot[][]=[
  [[-324,-169,12],[-286,-169,12],[-286,-59,12]],
  [[-190,-188,16],[-190,-142,16],[-190,-80,16],[-190,-50,11],[-190,-42,11],[-209,-21,10],[-209,0,9]],
  [[-190,-164,16],[-115,-164,17],[-57,-164,17],[0,-182,17]],
  [[-190,-50,11],[-100,-50,12],[-71,-50,12],[-57,-71,13],[0,-71,14]],
  [[0,-226,18],[83,-226,16],[83,-191,16],[115,-161,18],[123,-116,16],[158,-116,14],[158,-84,12],[158,-42,12],[180,-21,10],[180,0,6]],
  [[0,-61,14],[85,-61,11],[119,-61,11],[128,-84,12],[158,-84,12],[197,-84,12],[218,-119,13],[287,-119,12]],
  [[-223,0,8],[-223,98,9],[-223,129,9],[-209,144,10],[-209,177,10]],
  [[-223,98,9],[-193,98,9],[-156,88,10],[-120,88,10],[-84,88,10],[-48,104,11],[0,104,11]],
  [[212,0,6],[212,65,13],[212,168,8],[212,268,8],[212,301,8]],
  [[-128,292,7],[-94,292,7],[-58,292,7],[-42,276,7],[0,276,7],[43,276,7],[52,301,7],[212,301,8]],
  [[83,301,7],[83,331,7],[0,331,7]]
]
type Segment={x:number;z:number;y:number;dx:number;dz:number;dy:number;inv:number}
const network=new Map<number,Segment[]>()
const key=(x:number,z:number)=>floor(x/32)+64*floor(z/32)
const shoulder=18
for(const path of arteries)for(let n=1;n<path.length;n++){
  const [x,z,y]=path[n-1],[a,b,c]=path[n],dx=a-x,dz=b-z
  const segment={x,z,y,dx,dz,dy:c-y,inv:1/(dx*dx+dz*dz)}
  for(let i=floor((min(x,a)-shoulder)/32);i<=floor((max(x,a)+shoulder)/32);i++){
    for(let j=floor((min(z,b)-shoulder)/32);j<=floor((max(z,b)+shoulder)/32);j++){
      const id=i+j*64
      let cell=network.get(id)
      if(!cell)network.set(id,cell=[])
      cell.push(segment)
    }
  }
}
// No allocations in the height sampler. When height is omitted we want
// the nearest road instead (chart, tree clearance and surface texture).
export function districtRoad(x:number,z:number,height?:number){
  const segments=network.get(key(x,z))
  if(!segments)return height??Infinity
  let closest=Infinity,weight=0,levels=0
  for(const line of segments){
    const mx=x-line.x,mz=z-line.z
    const t=min(1,max(0,(mx*line.dx+mz*line.dz)*line.inv))
    const d2=(mx-line.dx*t)**2+(mz-line.dz*t)**2
    closest=min(closest,d2)
    if(height!==undefined&&d2<shoulder**2){
      // Fade between gradients near junctions. Picking just one segment
      // would introduce a vertical lip along its nearest-point boundary.
      const w=(1-d2/shoulder**2)**2/(1+d2)
      levels+=w*(line.y+t*line.dy)
      weight+=w
    }
  }
  const distance=sqrt(closest)
  if(height===undefined)return distance
  return weight?height+(levels/weight-height)*fade((shoulder-distance)/13):height
}

export function coastRelief(x:number,z:number,y:number,noise:number){
  if(z>156){
    const east=fade(x/200)
    const shore=max(197,193+31*east+35*fade((-x-74)/102)+6*sin(x*.048)+3*sin(x*.13))
    const mainland=shore-z
    // A divided southern shore: low airfield in the west, rocky headland
    // above the wharf and a small bay below the south barracks.
    const north=225+27*east+23*fade((-x-63)/91)+4*sin(.069*x)-14*fade((x-211)/25)
    const coast=southShore(x)
    const ends=192-abs(x-51)+25*cos((z-287)*.028)+5*sin(z*.13)
    const island=min(z-north,coast-z,ends)
    const shoreDistance=max(mainland,island)+noise*1.4
    if(island>mainland){
      // Keep the exposed headland modest beside the quayside cutting.
      y+=max(0,7+noise*1.2-y)*fade((shoreDistance+35)/18)
      y+=(min(y,36+.75*noise)-y)*fade((x-179)/48)
    }
    // A shallow approach on the western alluvial bank meets the launch
    // beaches. Fall away gently at first; stay deep between the islands.
    const west=fade((-x-122)/48)*(4.25+1.75*fade((-x-177)/80))
    const surf=-9+3*fade((shoreDistance+29)/12)+13*fade((shoreDistance+11+west)/26)
    const inner=fade((shoreDistance+4)/25)
    y=min(y,surf+(y-7)*inner)
  }
  // The two approach fills used to form submerged sills on each side
  // of the deck. Reconnect the turning basin to the open strait after
  // grading the road, keeping both banks and the centre piers fixed.
  if(z>116&&z<215&&x>80&&x<169){
    const thalweg=129-14*fade((150-z)/34)+9*fade((z-177)/34)
    const cut=fade((30-abs(x-thalweg))/17)*fade((z-116)/22)*fade((215-z)/19)
    y+=min(0,-4-y)*cut
  }
  if(x<144&&z< -54&&z> -174){
    const river=-109+7*sin(x*.044)+5*sin(x*.019)
    const edge=abs(z-river)-11-8*fade((-x-276)/96)
    const delta=max(x-43,0),lake=sqrt((x-58)**2*.38+(z+119)**2)-19
    const bank=min(edge+delta,lake)+noise*1.45
    // Split the floodplain from the river cut. This caps the waterline
    // gradient below high ground while preserving the navigation channel.
    const shoal=-5+10*fade((bank-1)/17)
    y=min(y,shoal+(y-5)*fade((bank-7)/21))
  }
  return y
}

export function gradeBanks(x:number,z:number,y:number){
  for(const b of erangelBridges){
    const dx=abs(x-b.x),inland=abs(z-b.z)-b.length/2
    if(dx>=18||inland>=18)continue
    // Continue the bank under the last 2 m of deck; otherwise a coarse
    // terrain LOD can expose a gap at the drivable end of the span.
    const bed=b.y-(b.y+5)*fade((-inland-2)/13)
    y+=(bed-y)*fade((18-dx)/11)*fade((18-inland)/13)
  }
  return y
}
