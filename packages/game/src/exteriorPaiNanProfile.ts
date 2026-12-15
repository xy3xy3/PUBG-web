import {exteriorBridgeHeight,type ExteriorBridge,type ExteriorRoad} from './exteriorInfrastructure.js'
import {paiNanFrame,paiNanToLocal,paiNanToWorld} from './exteriorPaiNanFrame.js'

// Only the offline exterior viewer uses this original little river and its
// bridge decks. The island grid, old channel graph and match map stay intact.
export const paiNanProfileExtent={uMin:-92,uMax:128,vMin:-142,vMax:142} as const
const corners=[paiNanToWorld(-92,-142),paiNanToWorld(-92,142),paiNanToWorld(128,-142),paiNanToWorld(128,142)]
const minX=Math.min(...corners.map(p=>p.x)),maxX=Math.max(...corners.map(p=>p.x))
const minZ=Math.min(...corners.map(p=>p.z)),maxZ=Math.max(...corners.map(p=>p.z))
export const paiNanProfileBounds={x:(minX+maxX)/2,z:(minZ+maxZ)/2,w:maxX-minX,d:maxZ-minZ}
export const paiNanLegacyBridgeId='sanhok-walk-0'
const halfDeck=16.5,deckY=2.50,deckWidth=4.2,deckLift=.56
const clamp=(p:number)=>Math.max(0,Math.min(1,p))
const smooth=(p:number)=>{const t=clamp(p);return t*t*(3-2*t)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

const bridgeAt=(id:string,v:number):ExteriorBridge=>({
  ...paiNanToWorld(0,v),id,
  dx:paiNanFrame.ux,dz:paiNanFrame.uz,axis:'x',y:deckY,
  length:halfDeck*2,width:deckWidth,lift:deckLift,
})
const deckStations=[-37,37] as const
const bridges:readonly ExteriorBridge[]=[
  bridgeAt('sanhok-painan-north',deckStations[0]),
  bridgeAt('sanhok-painan-south',deckStations[1]),
]
export const exteriorPaiNanWalkCrossings=()=>bridges

/** Cheap world-space rejection before computing the local projection. */
export function isNearPaiNanProfile(x:number,z:number){
  return x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ
}
export function inPaiNanProfile(u:number,v:number){
  const p=paiNanProfileExtent
  return u>=p.uMin&&u<=p.uMax&&v>=p.vMin&&v<=p.vMax
}

// Keep the *original* dry road alignments and even the covered part of
// their old approaches at exactly the original height, not the legacy
// suspended crossing (that is a different object from the road network).
type Segment={u:number;v:number;du:number;dv:number;inverse:number;half:number}
const roadCache=new WeakMap<readonly ExteriorRoad[],readonly Segment[]>()
function localRoads(roads:readonly ExteriorRoad[]){
  const existing=roadCache.get(roads)
  if(existing)return existing
  const local:Segment[]=[],p=paiNanProfileExtent
  for(const road of roads)for(let i=1;i<road.points.length;i++){
    const a=paiNanToLocal(road.points[i-1].x,road.points[i-1].z),b=paiNanToLocal(road.points[i].x,road.points[i].z)
    if(Math.max(a.x,b.x)<p.uMin-26||Math.min(a.x,b.x)>p.uMax+26||
       Math.max(a.z,b.z)<p.vMin-26||Math.min(a.z,b.z)>p.vMax+26)continue
    const du=b.x-a.x,dv=b.z-a.z,n=du*du+dv*dv
    if(n>0)local.push({u:a.x,v:a.z,du,dv,inverse:1/n,half:road.width*.5})
  }
  roadCache.set(roads,local)
  return local
}
function preserveOldRoad(u:number,v:number,roads:readonly ExteriorRoad[]){
  let clearance=Infinity
  for(const q of localRoads(roads)){
    const x=u-q.u,z=v-q.v,t=clamp((x*q.du+z*q.dv)*q.inverse)
    clearance=Math.min(clearance,Math.hypot(x-t*q.du,z-t*q.dv)-q.half)
  }
  return smooth(clearance/22)
}

/** One dry shelf on either bank, a continuous narrow wet channel, and
 * a feathered connection to the original exposed terrain. Depth is
 * fictional; retain original deeper bathymetry away from the new lips. */
export function exteriorPaiNanProfile(x:number,z:number,ground:number,roads:readonly ExteriorRoad[]){
  if(!isNearPaiNanProfile(x,z))return ground
  const local=paiNanToLocal(x,z),u=local.x,v=local.z
  if(!inPaiNanProfile(u,v))return ground
  // Outside the occupied village, the southeast bend opens more quickly
  // toward the older broad waterway; the northwest reach stays tighter and
  // bends the other way. Ease both bends back to the unmodified island.
  const distance=Math.abs(v),northwest=v<0
  const bend=smooth((distance-80)/22)*smooth((142-distance)/24)
  const approach=distance+(northwest?-5:6)*bend
  const strength=smooth((142-approach)/72)*smooth((u+92)/27)*smooth((128-u)/36)*preserveOldRoad(u,v,roads)
  if(strength===0)return ground
  const thalweg=.55*Math.sin(v*.035)*Math.cos(v*.013)+(northwest?-3.5:9)*bend
  const half=11+.20*Math.cos(v*.057)+(northwest?1:5)*bend
  const shore=Math.abs(u-thalweg)-half
  let target:number
  if(shore>=0){
    // At the taper a gently rising outer shoulder joins the displaced old
    // channel wall. It avoids a second puddle between the two sloping banks.
    const shoulder=.15*Math.min(28,Math.max(0,shore-5))*smooth((Math.abs(v)-70)/14)
    const bank=deckY*smooth(shore/5)+shoulder
    // House lots near the new banks can sit level while the native hills
    // return on the outside, rather than gaining a new raised road.
    const rim=smooth((Math.abs(u)-32)/45)
    target=mix(bank,Math.max(bank,ground),rim)
  }else{
    const wet=-shore,littoral=-Math.min(3.4,.43*wet)
    target=mix(littoral,Math.min(littoral,ground),smooth((wet-2)/7))
  }
  return mix(ground,target,strength)
}

/** Physical replacement, computed from the same bridge objects as the
 * renderer. 'undefined' here means the native/locally graded ground. */
export function exteriorPaiNanLocalDeck(u:number,v:number){
  if(Math.abs(u)>halfDeck+1e-7)return
  for(let i=0;i<deckStations.length;i++){
    if(Math.abs(v-deckStations[i])<=deckWidth/2+1e-7)return exteriorBridgeHeight(bridges[i],u)
  }
}
