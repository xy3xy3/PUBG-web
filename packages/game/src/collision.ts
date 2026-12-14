import {smokeHorizon} from './smoke.js'
import { Box3, Ray, Vector3, Euler, Matrix4 } from 'three'
import { OBB } from 'three/examples/jsm/math/OBB.js'
import {mapId,type World,type Box,type Vec,type State,type Player,type Car} from './types.js'
import { world } from './world.js'
import { terrainHeight } from './terrain.js'
import { clamp, distance } from './events.js'
import { bikeShape,motoShape,seatMount,type VehicleType } from './vehicles.js'
import { leanPose } from './lean.js'

const cell=(v:number)=>Math.floor(v/10)
const grids=new WeakMap<World,Map<number,Box[]>>()

// Static broad phase is shared by all rooms on this map. Door state belongs to each room.
function grid(map:World) {
  let bins=grids.get(map)
  if (!bins) {
    bins=new Map()
    for (const b of map.boxes)
      for (let i=cell(b.x-b.w/2); i<=cell(b.x+b.w/2); i++)
        for (let j=cell(b.z-b.d/2); j<=cell(b.z+b.d/2); j++) {
          const k=i*1024+j
          if (!bins.has(k)) bins.set(k,[])
          bins.get(k)!.push(b)
        }
    grids.set(map,bins)
  }
  return bins
}

export function solids(s:State,x:number,z:number,r:number,rz=r) {
  const bins=grid(world(mapId(s.config))), result:Box[]=[]
  const left=cell(x-r),right=cell(x+r),back=cell(z-rz),front=cell(z+rz)
  for (let i=left; i<=right; i++)
    for (let j=back; j<=front; j++) {
      const boxes=bins.get(i*1024+j)
      if (boxes) for (const b of boxes) {
        if (Math.abs(b.x-x)>r+b.w/2 || Math.abs(b.z-z)>rz+b.d/2) continue
        // A box occupies a rectangle of cells. Emit it at the first
        // common cell only, preserving the original order and tie breaks.
        if (i>left&&cell(b.x-b.w/2)<i || j>back&&cell(b.z-b.d/2)<j) continue
        if (!s.doors[b.id]) result.push(b)
      }
    }
  return result
}
const twoWheelBodies:Partial<Record<VehicleType,{halfWidth:number;halfLength:number;height:number}>>={
  motorcycle:motoShape,
  bike:bikeShape
}
const roadBody={halfWidth:1,halfLength:2.1,height:1.85}
const dimensions=(c:Car)=>twoWheelBodies[c.kind??'rover']??roadBody

export function atCar(c:Car,x:number,z:number,r:number) {
  const dx=x-c.x,dz=z-c.z
  if (Math.abs(dx)>3+r || Math.abs(dz)>3+r) return false
  const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw)
  const {halfWidth,halfLength}=dimensions(c)
  return Math.abs(dx*cos+dz*sin)<halfWidth+r && Math.abs(dz*cos-dx*sin)<halfLength+r
}
const orientation=new Euler(), matrix=new Matrix4(), hull=new OBB(), otherHull=new OBB()
// During a rollover keep the center over the axle and lift the body only
// enough to rest the lowest corner of the rotated hull on the road.
export function chassis(c:Car){
  const angle=c.flip??0
  const {halfWidth,height}=dimensions(c)
  const lift=halfWidth*Math.abs(Math.sin(angle))+height/2*Math.abs(Math.cos(angle))
  const base=new Vector3(0,lift,0).applyEuler(orientation.set(c.pitch||0,-c.yaw,c.roll||0,'YXZ')).add(c)
  const rotation=orientation.set(c.pitch||0,-c.yaw,(c.roll||0)+angle,'YXZ')
  return base.sub(new Vector3(0,height/2,0).applyEuler(rotation))
}
export function carPoint(c:Car,right:number,up:number,forward:number){
  const base=chassis(c)
  return new Vector3(right,up,-forward).applyEuler(orientation).add(base)
}
// The pelvis stays on the sill while the torso turns and rises above the roof.
export function seatPose(seat:number,out:boolean,relativeYaw:number,kind?:VehicleType){
  const {x,y,forward}=seatMount(seat,kind)
  // Straddle the spine; the raised passenger peers around the driver.
  if(kind==='motorcycle')return {hipX:x,hipY:y,eyeX:seat?(out&&Math.sin(relativeYaw)<0?-.31:.31):0,eyeY:y+.728,forward}
  // The open rear perch has no window sill. Keep the hips and eyes on the
  // centreline while turning, including shoulder and first-person views.
  if(kind==='buggy'||kind==='boat'||kind==='glider'||kind==='bike'||kind==='raft')return {hipX:x,hipY:y,eyeX:x,eyeY:y+.728,forward}
  const side=seat%2?1:-1
  const across=Math.max(0,-side*Math.sin(relativeYaw))
  const hipX=out?side*.945:x,hipY=out?1.195:y
  const eyeX=out?side*(1.15-.12*across):hipX
  const eyeY=out?2.17+.12*across:1.49
  return {hipX,hipY,eyeX,eyeY,forward}
}
function carBox(c:Car,body=hull) {
  const base=chassis(c)
  body.rotation.setFromMatrix4(matrix.makeRotationFromEuler(orientation))
  const {halfWidth,halfLength,height}=dimensions(c)
  body.halfSize.set(halfWidth,height/2,halfLength)
  body.center.set(0,height/2,0).applyMatrix3(body.rotation).add(base)
  return body
}
function boxBounds(b:Box) {
  bounds.min.set(b.x-b.w/2,b.y,b.z-b.d/2)
  bounds.max.set(b.x+b.w/2,b.y+b.h,b.z+b.d/2)
  return bounds
}
export function overlapsCar(c:Car,b:Box) {
  return carBox(c).intersectsBox3(boxBounds(b))
}
export function obstructed(s:State,c:Car) {
  const body=carBox(c)
  for (const b of solids(s,c.x,c.z,3.1)) {
    // OBB overlap includes touching faces. A deck directly under the tires
    // supports the chassis; its sides, overhead span and railings stay solid.
    if (b.kind==='bridge' && c.y>=b.y+b.h-.001) continue
    if (body.intersectsBox3(boxBounds(b))) return true
  }
  for (const v of s.cars) {
    if (v.id!==c.id && Math.abs(v.x-c.x)<6 && Math.abs(v.z-c.z)<6 && body.intersectsOBB(carBox(v,otherHull))) return true
  }
  return false
}
const actorHalfWidth=.31
export function touchesCar(c:Car,p:Player){
  if(p.car||!atCar(c,p.x,p.z,.48))return false
  bounds.min.set(p.x-actorHalfWidth,p.y,p.z-actorHalfWidth)
  bounds.max.set(p.x+actorHalfWidth,p.y+height(p),p.z+actorHalfWidth)
  return carBox(c).intersectsBox3(bounds)
}

// Contact quality in the moving hull's local frame. The center of the
// leading face counts fully; a clipped corner or side brush does not.
export function roadContactWeight(c:Car,right:number,leading:number){
  const {halfWidth,halfLength}=dimensions(c)
  const overlap=clamp((halfWidth+actorHalfWidth-Math.abs(right))/(halfWidth*.4+actorHalfWidth),0,1)
  return .2+.8*overlap*clamp(leading/halfLength,0,1)
}
export const height=(p:Player)=>p.down || p.stance==='prone' ? .65 : p.stance==='crouch' ? 1.26 : 1.82
export function eye(p:Player):Vec {
  const {head,lower}=leanPose(p.lean)
  return {x:p.x+head*Math.cos(p.yaw),y:p.y+height(p)-.16-lower,z:p.z+head*Math.sin(p.yaw)}
}

// Test the whole path, not just the endpoint, so a thin wall can't be
// crossed by the head when the avatar turns or walks into cover.
export function clearLean(s:State,p:Player,desired:number){
  if(!desired)return 0
  const h=height(p),c=Math.cos(p.yaw),sn=Math.sin(p.yaw)
  const fits=(x:number,bottom:number,top:number,r:number)=>
    clear(s,p.x+c*x,p.y+bottom,p.z+sn*x,top-bottom,r)
  const steps=Math.ceil(Math.abs(desired)*5)
  let allowed=0
  for(let i=1;i<=steps;i++){
    const amount=desired*i/steps
    const pose=leanPose(amount),neck=h-.3-pose.lower
    if(!fits(pose.head,neck,h-pose.lower,.2)||
       !fits(pose.chest,neck*.68,neck,.225)||
       !fits(pose.arm+Math.sign(amount)*pose.armWidth,neck*.56,neck*.96,.096))break
    allowed=amount
  }
  return allowed
}
// Foot contact and headroom only need an extremum or an early exit,
// never an allocated list. Multiple hits of the same box are idempotent.
function column(s:State,x:number,z:number,r:number,top:number,bottom?:number) {
  const bins=grid(world(mapId(s.config)))
  const right=cell(x+r),back=cell(z-r),front=cell(z+r)
  let highest=-Infinity
  for(let i=cell(x-r);i<=right;i++)for(let j=back;j<=front;j++){
    const boxes=bins.get(i*1024+j)
    if(!boxes)continue
    for(const b of boxes){
      if(Math.abs(b.x-x)>r+b.w/2 || Math.abs(b.z-z)>r+b.d/2)continue
      const cap=b.y+b.h
      if(bottom===undefined){
        if(cap<=top+.001&&cap>highest&&!s.doors[b.id])highest=cap
      }else if(top>b.y&&bottom<cap-.001&&!s.doors[b.id])return Infinity
    }
  }
  return highest
}
export function clear(s:State,x:number,y:number,z:number,h:number,r=.32,ignoreCar?:string) {
  if(column(s,x,z,r,y+h,y)===Infinity)return false
  for(const c of s.cars) {
    if(c.id===ignoreCar||Math.abs(c.x-x)>3+r || Math.abs(c.z-z)>3+r) continue
    bounds.min.set(x-r,y+.001,z-r)
    bounds.max.set(x+r,y+h,z+r)
    if(carBox(c).intersectsBox3(bounds)) return false
  }
  return true
}
export function floor(s:State,x:number,z:number,y:number,r=.32) {
  let g=Math.max(terrainHeight(s,x,z),column(s,x,z,r,y))
  for(const c of s.cars) {
    if(!atCar(c,x,z,r)) continue
    ray.origin.set(x,c.y+6,z)
    ray.direction.set(0,-1,0)
    if (carBox(c).intersectRay(ray,hit) && hit.y<=y+.001) g=Math.max(g,hit.y)
  }
  return g
}

const ray=new Ray(), bounds=new Box3(), hit=new Vector3()
export function beam(from:Vec,to:Vec) {
  ray.origin.copy(from)
  ray.direction.copy(to).sub(ray.origin).normalize()
  return ray
}
export function hitBox(r:Ray,x:number,y:number,z:number,rx:number,h:number,rz:number) {
  bounds.min.set(x-rx,y,z-rz)
  bounds.max.set(x+rx,y+h,z+rz)
  if (bounds.containsPoint(r.origin)) return 0
  return r.intersectBox(bounds,hit) ? hit.distanceTo(r.origin) : Infinity
}
export function hitCar(r:Ray,c:Car) {
  const body=carBox(c)
  if(body.containsPoint(r.origin)) return 0
  return body.intersectRay(r,hit)?hit.distanceTo(r.origin):Infinity
}
export function trace(s:State,from:Vec,to:Vec,pad=0,contact?:{surface?:string}):number {
  const r=beam(from,to), d=distance(from,to)
  let nearest=d
  if(contact)contact.surface=undefined
  const boxes=solids(s,(from.x+to.x)/2,(from.z+to.z)/2,Math.abs(from.x-to.x)/2+pad,Math.abs(from.z-to.z)/2+pad)
  for (const b of boxes) {
    const depth=hitBox(r,b.x,b.y-pad,b.z,b.w/2+pad,b.h+pad*2,b.d/2+pad)
    if(depth<nearest){
      nearest=depth
      if(contact)contact.surface=b.id
    }
  }
  const {x,y,z}=r.direction
  if (mapId(s.config)==='foundry' || s.config.mode==='br' || y<0) {
    const increment=clamp(d/12,.2,1.8)
    for(let i=0;i<nearest;i+=increment) {
      const t=Math.min(i+increment,nearest)
      if (from.y+y*t<terrainHeight(s,from.x+x*t,from.z+z*t)+pad){
        if(contact)contact.surface=undefined
        // A steep ray can reach the floor in the very first sample.
        let lo=i,hi=t
        for(let n=0;n<8;n++){
          const mid=(lo+hi)*.5
          if(from.y+y*mid<terrainHeight(s,from.x+x*mid,from.z+z*mid)+pad)hi=mid
          else lo=mid
        }
        return lo
      }
    }
  }
  return nearest
}
export function reachable(s:State,p:Player,at:Vec,offset=.2) {
  const o=eye(p)
  const t={x:at.x,y:at.y+offset,z:at.z}
  return trace(s,o,t)>=distance(o,t)-.001
}
export function canSee(s:State,a:Player,b:Player):boolean {
  const o=eye(a),t=eye(b)
  const d=distance(o,t)
  if (trace(s,o,t)<d-.001) return false
  const r=beam(o,t)
  // Even fully tilted, the largest hull lies within 4 m of c:
  // its centre lifts at most 1.37 m and the half diagonal is <2.51 m.
  const left=Math.min(o.x,t.x)-4,right=Math.max(o.x,t.x)+4
  const back=Math.min(o.z,t.z)-4,front=Math.max(o.z,t.z)+4
  for(const c of s.cars) {
    if(c.x<left||c.x>right||c.z<back||c.z>front)continue
    if(a.car!==c.id&&b.car!==c.id&&hitCar(r,c)<d)return false
  }
  return smokeHorizon(s,o,t)>=d
}
