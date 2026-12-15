import {buildExteriorNetwork} from './exteriorInfrastructure.js'
import {exteriorBlueprint,type OverviewPoint} from './exteriorBlueprint.js'

import {exteriorBootcampRoadGrade} from './exteriorBootcampRoads.js'
import {exteriorCaveProfile,inExteriorCave} from './exteriorCaveProfile.js'
import {exteriorLakawiPanGrade} from './exteriorLakawiPans.js'
import {exteriorParadiseRoadGrade} from './exteriorParadiseRoads.js'
import {exteriorQuarryPondLevel,exteriorQuarryProfile,inExteriorQuarry} from './exteriorQuarryProfile.js'
import {paiNanToLocal} from './exteriorPaiNanFrame.js'
import {exteriorPaiNanLocalDeck,exteriorPaiNanProfile,inPaiNanProfile,isNearPaiNanProfile} from './exteriorPaiNanProfile.js'
export {exteriorQuarryAccess,exteriorQuarryBounds,exteriorQuarryPonds,exteriorQuarryRockMask} from './exteriorQuarryProfile.js'

type Island=keyof typeof exteriorBlueprint
const cellMetres=8
const cache=new Map<Island,ReturnType<typeof bake>>()
const sat=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>{const t=sat(v);return t*t*(3-2*t)}

// A 2D map tells us planimetry, not elevation. Use independent relief envelopes
// at observed uplands for a metric-scale prototype; never describe these
// elevation values, the seabed, or cliff profiles as measured PUBG data.
type Hill=readonly [east:number,south:number,w:number,d:number,height:number,azimuth?:number]
const relief:Record<Island,readonly Hill[]>={
  br:[
    [535,112,55,81,150,.64],[582,80,48,44,61,-.4],[513,160,60,41,70,.42],
    [208,292,73,39,119,-.78],[179,342,46,34,46,-.32],[152,476,59,53,64,-.46],
    [361,193,37,66,47],[612,351,53,78,64],[453,560,109,44,58],
    [475,646,96,36,32],[340,370,70,56,26],
  ],
  sanhok:[
    [211,335,43,87,108,.71],[245,292,28,46,43,.37],[529,124,44,56,102,.63],
    [572,181,52,28,58,.60],[517,315,53,75,70,.42],
    [399,418,37,52,39],[329,624,93,73,78],[567,523,64,86,59],
    [591,205,72,70,30],[237,549,49,66,46],
  ],
}
function scanline(poly:readonly OverviewPoint[],v:number){
  const cuts:number[]=[]
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [x,z]=poly[i],[a,b]=poly[j]
    if((z>v)!==(b>v))cuts.push(x+(a-x)*(v-z)/(b-z))
  }
  return cuts.sort((a,b)=>a-b)
}
function segmentDistance(x:number,z:number,a:OverviewPoint,b:OverviewPoint){
  const u=x-a[0],v=z-a[1],dx=b[0]-a[0],dz=b[1]-a[1]
  const t=sat((u*dx+v*dz)/(dx*dx+dz*dz))
  return Math.hypot(u-dx*t,v-dz*t)
}
// A worker can transfer a freshly baked grid without detaching a grid
// already in use by a view. Ordinary matches never need to call these.
export const exteriorReady=(map:Island)=>cache.has(map)
export const bakeExteriorGrid=(map:Island)=>bake(map).height.buffer
export function adoptExteriorGrid(map:Island,buffer:unknown){
  const extent=exteriorBlueprint[map].extent,size=extent/cellMetres+1
  if(cache.has(map)||!(buffer instanceof ArrayBuffer)||buffer.byteLength!==size*size*4)return false
  const height=new Float32Array(buffer)
  for(let i=0;i<height.length;i++)if(!Number.isFinite(height[i]))return false
  cache.set(map,{extent,size,height})
  return true
}

function bake(map:Island){
  const model=exteriorBlueprint[map],size=model.extent/cellMetres+1
  const wet=new Uint8Array(size*size).fill(1),dist=new Float32Array(wet.length).fill(Infinity)
  const step=768/(size-1)
  for(let z=0;z<size;z++){
    for(const [polys,water] of [[model.land,0],[model.lakes??[],1]] as const){
      for(const poly of polys){
        const cuts=scanline(poly,z*step)
        for(let k=0;k+1<cuts.length;k+=2){
          const l=Math.ceil(cuts[k]/step),r=Math.min(size-1,Math.floor(cuts[k+1]/step))
          wet.fill(water,z*size+l,z*size+r+1)
        }
      }
    }
  }
  // Only the known inland river track needs cutting through land. The
  // tropical channels have already been cut by the three separate shores.
  if(map==='br')for(const path of model.channels)for(let k=1;k<path.length;k++){
    const a=path[k-1],b=path[k],width=2.8+(1-k/path.length)*4.2
    const l=Math.floor((Math.min(a[0],b[0])-width)/step),r=Math.ceil((Math.max(a[0],b[0])+width)/step)
    const n=Math.floor((Math.min(a[1],b[1])-width)/step),s=Math.ceil((Math.max(a[1],b[1])+width)/step)
    for(let z=n;z<=s;z++)for(let x=l;x<=r;x++)
      if(segmentDistance(x*step,z*step,a,b)<width)wet[z*size+x]=1
  }
  // Approximate Euclidean distance to the next shore. Two finite 8-neighbor
  // passes avoid searching every polygon edge for each gameplay query.
  for(let z=1;z<size-1;z++)for(let x=1;x<size-1;x++){
    const i=z*size+x,w=wet[i]
    if(wet[i-1]!==w||wet[i+1]!==w||wet[i-size]!==w||wet[i+size]!==w)dist[i]=.5
  }
  const d=Math.SQRT2
  for(let z=1;z<size-1;z++)for(let x=1;x<size-1;x++){
    const i=z*size+x
    dist[i]=Math.min(dist[i],1+dist[i-1],1+dist[i-size],d+dist[i-size-1],d+dist[i-size+1])
  }
  for(let z=size-2;z>0;z--)for(let x=size-2;x>0;x--){
    const i=z*size+x
    dist[i]=Math.min(dist[i],1+dist[i+1],1+dist[i+size],d+dist[i+size-1],d+dist[i+size+1])
  }
  const ridges=relief[map].map(([a,b,w,d,h,yaw=0])=>
    [a,b,1/w,1/d,h,Math.cos(yaw),Math.sin(yaw)] as const)
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const i=z*size+x,metres=dist[i]*cellMetres
    if(wet[i]){dist[i]=-Math.min(42,metres*.32);continue}
    const east=x*step,south=z*step
    let hills=0
    for(const [a,b,iw,id,h,cos,sin] of ridges){
      const dx=east-a,dz=south-b
      const u=(dx*cos+dz*sin)*iw,v=(-dx*sin+dz*cos)*id
      const notch=.11*Math.sin(.07*dx+.14*dz)*Math.sin(.18*dz)
      const shape=1-u*u-v*v+notch
      if(shape>0)hills+=h*smooth(shape)
    }
    const ripple=Math.sin(east*.085+south*.027)*Math.cos(east*.031-south*.046)*7+
      Math.sin(east*.26-south*.18)*2
    dist[i]=.17*Math.min(37,metres)+smooth((metres-11)/87)*Math.max(0,5+hills+ripple)
  }
  return {size,height:dist,extent:model.extent}
}

/** Draft exterior only. Runtime rounds the same four samples on client/server once integrated. */
function exteriorBed(map:Island,x:number,z:number){
  let b=cache.get(map)
  if(!b){b=bake(map);cache.set(map,b)}
  const {extent,height,size}=b
  if(Math.abs(x)>extent/2||Math.abs(z)>extent/2)return -42
  const u=(x+extent/2)/cellMetres,v=(z+extent/2)/cellMetres
  const i=Math.min(Math.floor(u),size-2),j=Math.min(Math.floor(v),size-2),k=j*size+i
  const tx=u-i,tz=v-j
  return (1-tz)*(height[k]*(1-tx)+height[k+1]*tx)+tz*(height[k+size]*(1-tx)+height[k+size+1]*tx)
}

const routes=new Map<Island,ReturnType<typeof buildExteriorNetwork>>()
export function exteriorNetwork(map:Island){
  let layout=routes.get(map)
  if(!layout){
    layout=buildExteriorNetwork(map,(x,z)=>exteriorBed(map,x,z))
    routes.set(map,layout)
  }
  return layout
}

/** Continuous ground and riverbed, including road cuts but never a raised deck. */
export function exteriorHeight(map:Island,x:number,z:number){
  const network=exteriorNetwork(map),ground=network.height(x,z)
  if(map==='sanhok'){
    if(inExteriorQuarry(x,z))return exteriorQuarryProfile(x,z,ground,network.roadDistance(x,z))
    if(inExteriorCave(x,z))return exteriorCaveProfile(x,z,ground,network.roadDistance(x,z))
    // Salt beds alter only their bounded exploration ground. The thin
    // reflective film is not an inland swimming volume or a sea-level change.
    const other=exteriorLakawiPanGrade(x,z,exteriorPaiNanProfile(x,z,ground,network.roads))
    const roads=exteriorBootcampRoadGrade(x,z,other,network.roads,network.height)
    return exteriorParadiseRoadGrade(x,z,roads,network.roads,network.height)
  }
  return ground
}

/** Inland water uses its own level and never changes the sea height or
 * the other islands. The same authored ponds bound the mesh. */
export function exteriorQuarryWater(map:Island,x:number,z:number){
  if(map!=='sanhok')return
  const surface=exteriorQuarryPondLevel(x,z)
  if(surface!==undefined&&exteriorHeight(map,x,z)<surface)return surface
}

/** Top surface for walkers; boats and the terrain mesh use exteriorHeight. */
export function exteriorActiveDeckHeight(map:Island,x:number,z:number){
  const layout=exteriorNetwork(map)
  if(map==='sanhok'&&isNearPaiNanProfile(x,z)){
    const p=paiNanToLocal(x,z)
    // This window contains the old village span and no highway bridge.
    // Do not return the old deck under the relocated pedestrian spans.
    if(inPaiNanProfile(p.x,p.z))return exteriorPaiNanLocalDeck(p.x,p.z)
  }
  return layout.deck(x,z)
}
export function exteriorSurface(map:Island,x:number,z:number){
  return exteriorActiveDeckHeight(map,x,z)??exteriorHeight(map,x,z)
}

export const exteriorTileSize=200
export type ExteriorLOD=0|1|2|3

/** A bounded renderer-ready tile. It is always sampled in world metres, so
 * adjacent tiles and shared LOD vertices read identical values, including
 * coasts and cuts. A renderer may add skirts where fine and coarse edges meet. */
export function exteriorTile(map:Island,column:number,row:number,lod:ExteriorLOD){
  const edge=exteriorBlueprint[map].extent/2,side=exteriorTileSize
  const cells=exteriorBlueprint[map].extent/side
  if(![column,row,lod].every(Number.isInteger)||column<0||row<0||column>=cells||row>=cells||lod<0||lod>3)
    throw new RangeError('Exterior tile outside the selected map')
  const origin={x:-edge+column*side,z:-edge+row*side}
  const subdivisions=64>>lod,stride=subdivisions+1,delta=side/subdivisions
  const heights=new Float32Array(stride*stride)
  for(let i=0;i<stride;i++)for(let j=0;j<stride;j++)
    heights[i*stride+j]=exteriorHeight(map,origin.x+j*delta,origin.z+i*delta)
  return {origin,stride,delta,heights}
}
