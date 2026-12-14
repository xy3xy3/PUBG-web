import {Euler,Quaternion,type Ray} from 'three'
import type {State,Car} from './types.js'
import {chassis,carPoint,hitCar} from './collision.js'
import {clamp} from './events.js'
import {cabinContact} from './cabinFrame.js'
import {hasRoadTires} from './vehicles.js'
import {terrainRoadHeight} from './terrain.js'

// Skeld baseline: 80 per tire. The relative increases for the two off-road
// vehicles are inspired by the PC 44.1 balance note, not absolute PC stats.
// https://pubg.com/en/news/11338
export const tireMax=(c:Pick<Car,'kind'>)=>c.kind==='buggy'?86:(c.kind??'rover')==='rover'?104:80
export type Tires=[number,number,number,number]
export function newTires(c:Pick<Car,'kind'>):Tires{
  const hp=tireMax(c)
  return [hp,hp,hp,hp]
}
// FL, FR, RL, RR. Model space uses negative Z for forward.
export const hubs=[{x:-.85,z:-1.31},{x:.85,z:-1.31},{x:-.85,z:1.31},{x:.85,z:1.31}] as const
export const tireWidthScale=(kind:Car['kind'])=>kind==='sedan'?.764:kind==='coupe'?.88:1
export const tireScale=(c:Car,i:number)=>c.tires?.[i]===0?.69:1
export function hubHeight(s:State,c:Car,i:number){
  if(c.flip)return .43
  const {x,z}=hubs[i],at=carPoint(c,x,0,-z)
  return clamp(.43+terrainRoadHeight(s,at.x,at.z)-at.y,.334,.514)-.43*(1-tireScale(c,i))
}

export function hurtTire(c:Car,i:number,damage:number){
  if(!hasRoadTires(c))return
  const next:Tires=c.tires?[...c.tires]:newTires(c)
  next[i]=Math.max(0,next[i]-damage)
  c.tires=next
}

export function tireGrip(c:Car){
  const [fl,fr,rl,rr]=c.tires??[]
  const front=Number(fl===0)+Number(fr===0)
  const flats=front+Number(rl===0)+Number(rr===0)
  const pull=(Number(fr===0)-Number(fl===0))*.035+(Number(rr===0)-Number(rl===0))*.019
  return {front,flats,pull}
}

// Intersection of the cylinder's axial slab and circular cross-section.
// This also handles a ray parallel to the axle or already inside a tire.
function cylinder(x:number,y:number,z:number,dx:number,dy:number,dz:number,r:number,w:number){
  let enter=0,exit=Infinity
  if(Math.abs(dx)>1e-8){
    const a=(-w-x)/dx,b=(w-x)/dx
    enter=Math.max(enter,Math.min(a,b))
    exit=Math.max(a,b)
    if(exit<enter)return Infinity
  }else if(Math.abs(x)>w)return Infinity
  const d=dy*dy+dz*dz,b=y*dy+z*dz,c=y*y+z*z-r*r
  if(d<1e-14)return c<=0?enter:Infinity
  const disc=b*b-d*c
  if(disc<0)return Infinity
  const root=Math.sqrt(disc)
  enter=Math.max(enter,(-b-root)/d)
  return enter<=Math.min(exit,(-b+root)/d)?enter:Infinity
}

// Broad hull is unchanged for movement/visibility. Resolve a wheel only on
// an exposed surface, not through the far side of the body or other cover.
export function vehicleContact(s:State,c:Car,ray:Ray,limit:number,includeSockets=false){
  if(Math.abs(ray.origin.x-c.x)>limit+4||Math.abs(ray.origin.z-c.z)>limit+4)return
  const body=hitCar(ray,c),kind=c.kind??'rover'
  let tire=-1,distance=body
  const refine=!includeSockets&&body<limit&&(kind==='rover'||kind==='sedan')
  if(c.hp&&(body>0||refine)&&hasRoadTires(c)){
    const rotation=new Quaternion().setFromEuler(new Euler(c.pitch??0,-c.yaw,(c.roll??0)+(c.flip??0),'YXZ')).invert()
    const p=ray.origin.clone().sub(chassis(c)).applyQuaternion(rotation)
    const v=ray.direction.clone().applyQuaternion(rotation)
    // Upper contacts are separate; wheel and repair queries keep the broad hull.
    if(refine){
      const frame=cabinContact(kind,p,v,body)
      if(frame!==undefined)return frame<limit?{distance:frame,tire}:undefined
      if(body===0)return {distance,tire}
    }
    const rough=c.kind!=='sedan'&&c.kind!=='coupe'
    const width=(rough?.1595:.132)*tireWidthScale(c.kind)
    let first=Infinity
    for(let i=0;i<hubs.length;i++){
      if(!includeSockets&&(c.missingTires??0)&(1<<i))continue
      const hub=hubs[i],angle=i<2?c.steer??0:0
      const a=Math.cos(angle),b=Math.sin(angle),x=p.x-hub.x,z=p.z-hub.z
      const t=cylinder(a*x+b*z,p.y-hubHeight(s,c,i),a*z-b*x,
        a*v.x+b*v.z,v.y,a*v.z-b*v.x,(rough?.44:.423)*(includeSockets?1:tireScale(c,i)),width)
      // Sedan wheels are slightly inset from the rectangular coarse hull.
      if(t<first&&t<body+.08&&t<limit){tire=i;first=t;distance=Math.min(body,t)}
    }
  }
  if(distance<limit)return {distance,tire}
}
