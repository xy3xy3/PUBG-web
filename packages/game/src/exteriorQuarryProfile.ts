// Independently authored local excavation on the 4 km survey island.
// The dry west-to-east road separates a short northern cut from a longer
// southern quarry. These are not measured dimensions or imported terrain.
type Pond=Readonly<{
  x:number;z:number;rx:number;rz:number;angle:number;water:number
}>
type Basin=Readonly<{
  x:number;z:number;rx:number;rz:number;angle:number;bench:number
  pond:Pond;depth:number
  cores:readonly (readonly [x:number,z:number,rx:number,rz:number,relief:number])[]
}>

const north:Pond={x:620,z:360,rx:30,rz:22,angle:-.12,water:4.8}
const south:Pond={x:660,z:516,rx:39,rz:50,angle:.16,water:5.45}
export const exteriorQuarryPonds=[north,south] as const
export const exteriorQuarryBounds={minX:553,maxX:731,minZ:319,maxZ:596} as const

const cuts:readonly Basin[]=[
  {x:615,z:365,rx:43,rz:33,angle:-.15,bench:5.48,pond:north,depth:1.36,
    cores:[[621,366,12,9,7.8]]},
  {x:644,z:505,rx:62,rz:76,angle:.17,bench:5.99,pond:south,depth:2.13,
    cores:[[651,478,11,10,10.6],[679,523,12,14,9.9],[642,550,11,9,5.65]]},
]

export const exteriorQuarryAccess=[
  [{x:604,z:400},{x:604,z:388},{x:604,z:377},{x:602,z:355}],
  [{x:610,z:416},{x:610,z:442},{x:610,z:476},{x:626,z:489}],
] as const

const ease=(a:number,b:number,v:number)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return t*t*(3-2*t)
}
function radial(shape:Pick<Pond,'x'|'z'|'rx'|'rz'|'angle'>,x:number,z:number,rough=false){
  const u=x-shape.x,v=z-shape.z,c=Math.cos(shape.angle),s=Math.sin(shape.angle)
  const east=(u*c+v*s)/shape.rx,south=(v*c-u*s)/shape.rz
  const r=Math.hypot(east,south)
  if(!rough||r>1.35||r<.0001)return r
  const a=Math.atan2(south,east)
  return r*(1+.048*Math.sin(3*a+.35)+.030*Math.cos(5*a+.56)+.022*Math.sin(9*a-.3))
}
export function inExteriorQuarry(x:number,z:number){
  const b=exteriorQuarryBounds
  return x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ
}

function roadWeight(distance:number){
  // Grade and shoulders are still owned by the original road network.
  return ease(13.5,27,distance)
}
// These broad contours describe the dry outer material only. Keep using
// the original rough ellipses for the excavation, tracks and water.
export function exteriorQuarryRockMask(x:number,z:number,roadDistance=0){
  if(!inExteriorQuarry(x,z))return 0
  const b=exteriorQuarryBounds
  const border=ease(0,6,Math.min(x-b.minX,b.maxX-x,z-b.minZ,b.maxZ-z))
  const offRoad=roadWeight(roadDistance)
  return Math.max(...cuts.map((cut,i)=>{
    const r=radial(cut,x,z,true),old=1-ease(.80,1.10,r)
    if(!offRoad||!border||r<=.78||r>=1.20)return old
    const c=Math.cos(cut.angle),s=Math.sin(cut.angle),dx=x-cut.x,dz=z-cut.z
    const u=(dx*c+dz*s)/cut.rx,v=(dz*c-dx*s)/cut.rz
    // A blunt, broad wedge in the north; two off-register curved lobes
    // meet at the southern waist. No measured left/right width claim.
    const shape=i===0
      ? Math.max(.91*Math.abs(v),.86*Math.abs(u)+.48*Math.abs(v))
      : Math.hypot((u-.075*v)/(1-.25*(1-ease(.04,.62,Math.abs(v)))),v)
    const edge=ease(.78,.96,r)*(1-ease(1.10,1.20,r))
    const awayFromWater=ease(1.03,1.16,radial(cut.pond,x,z))
    const awayFromTrack=ease(10,14,metresToAccess(exteriorQuarryAccess[i],x,z))
    return old+((1-ease(.80,1.10,shape))-old)*edge*offRoad*border*awayFromWater*awayFromTrack
  }))
}
export function exteriorQuarryPondLevel(x:number,z:number){
  if(!inExteriorQuarry(x,z))return
  for(const pond of exteriorQuarryPonds)if(radial(pond,x,z)<1)return pond.water
}

function metresToAccess(route:ReadonlyArray<Readonly<{x:number;z:number}>>,x:number,z:number){
  let distance=Infinity
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],u=x-a.x,v=z-a.z,dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz)))
    distance=Math.min(distance,Math.hypot(u-dx*t,v-dz*t))
  }
  return distance
}

// Apply after the normal road grade, only on land. Separate bench and
// water-bed cuts leave dry gravel shelves around each shallow silt pool.
export function exteriorQuarryProfile(x:number,z:number,ground:number,roadDistance:number){
  if(ground<=0||!inExteriorQuarry(x,z))return ground
  const protect=roadWeight(roadDistance)
  if(!protect)return ground
  for(const [index,cut] of cuts.entries()){
    const r=radial(cut,x,z,true)
    if(r>=1.10)continue
    const blend=protect*(1-ease(.88,1.10,r))
    const rise=cut.bench+2.05*ease(.61,.73,r)+3.1*ease(.83,.90,r)+2.3*ease(.95,1.06,r)
    const p=radial(cut.pond,x,z,true)
    const puddle=(index
      ? (cut.bench-cut.pond.water+cut.depth)*(1-ease(.54,.93,p))
      : (rise-cut.pond.water+cut.depth)*(1-ease(.61,.97,p)))
    // Leave the haul track as a continuous dry ramp, not an abrupt step
    // over the cuts. The saucer stays irregular off the access path.
    const margin=1-ease(4,10,metresToAccess(exteriorQuarryAccess[index],x,z))
    const work=rise-puddle
    const track=Math.min(ground,cut.bench+.12+(index ? .80 : 1)*ease(.48,1.03,r))
    // A broken crest along the north face, not a raised ring around
    // either pond. Leave the western haul track and the road clear.
    const crest=(index ? .85 : 2.5)*(1-ease(.036,.15,Math.abs(r-.875)))*
      ease(-.45,.68,(cut.z-z)/cut.rz)*(.74+.26*Math.sin((x-z)*.16))
    let profile=(Math.min(ground,work)+crest)*(1-margin)+track*margin
    for(const [cx,cz,rx,rz,height] of cut.cores){
      const u=(x-cx)/rx,v=(z-cz)/rz
      const rock=Math.max(Math.hypot(u,v),Math.abs(.82*u+.7*v),Math.abs(.64*u-.78*v))
      const crown=1-ease(.30+.036*Math.sin(u*12+v*8),1.0,rock)
      profile+=height*crown*(1-margin)
    }
    return ground+(profile-ground)*blend
  }
  return ground
}
