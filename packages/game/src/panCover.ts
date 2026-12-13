import {Euler,LatheGeometry,MathUtils,Quaternion,Ray,Vector2,Vector3} from 'three'
import type {Player,Vec} from './types.js'
import {height} from './collision.js'
import {leanPose} from './lean.js'

const {smoothstep,clamp}=MathUtils
const q=(x:number,y:number,z:number)=>new Quaternion().setFromEuler(new Euler(x,y,z))
const up=new Vector3(0,1,0)

// Shared original prop. Local origin is the palm; +Y runs along the handle.
// Bake only the spun shell, not the grip, markings or ornamental outer ring.
export const bowlOffset=.249
export function panBowl(){
  const profile=[[0,.026],[.087,.026],[.101,.019],[.124,-.016],[.125,-.022],
    [.119,-.022],[.098,.012],[.086,.018],[0,.018]]
  return new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),32)
    .rotateX(Math.PI/2).translate(0,bowlOffset,0)
}

// The outgoing hand still owns the prop during the stow part of a switch.
export function handPose(p:Player){
  const task=p.task
  if(task?.kind!=='switch')return {slot:p.slot,travel:0}
  const stow=task.stow??0,elapsed=task.duration-task.time
  if(elapsed<stow)return {slot:task.fromSlot??p.slot,travel:smoothstep(elapsed,0,stow)}
  return {slot:p.slot,travel:smoothstep(task.time,0,task.duration-stow)}
}
export function panSweep(sweep:number){
  const arc=Math.sin(Math.PI*sweep)
  return {x:.44-.66*sweep,y:-.11+.08*arc,z:-.21-.33*arc,tilt:-.74-.35*arc,roll:-1.18+2.35*sweep}
}
export type PanCover={held:boolean;grip:Vector3;rotation:Quaternion}

// One actor-local mount sampled from simulation state, never an animation
// frame counter, screen width or viewpoint. This also makes rewind immutable.
export function panMount(p:Player,release?:Vec):PanCover|undefined{
  if(p.slots[4]?.id!=='pan'||!p.alive||p.car||p.launched||
    (p.motion!=='ground'&&p.motion!=='air'))return
  const {slot,travel}=handPose(p),lean=leanPose(p.lean)
  const prone=p.stance==='prone'||p.down,crouch=!prone&&(p.stance==='crouch'||p.task?.kind==='revive')
  const held=slot===4&&!p.down&&!['heal','boost','revive','refuel'].includes(p.task?.kind??'')
  if(!held||travel){
    const rotation=q(prone?-1.37:crouch?-.33:-.09,0,2.86)
    const grip=new Vector3(lean.hip-.055,prone?.413:crouch?.438:.773,prone?.40:crouch?.342:.248)
      .addScaledVector(up.clone().applyQuaternion(rotation),-bowlOffset)
    if(!held)return {held,grip,rotation}
    const hand=heldPose(p)
    hand.grip.lerp(grip,travel)
    hand.grip.x+=.26*Math.sin(Math.PI*travel)
    return {held,grip:hand.grip,rotation:hand.rotation.slerp(rotation,travel)}
  }
  if(release){
    const grip=new Vector3().copy(release).sub(p).applyAxisAngle(up,p.yaw)
    return {held,grip,rotation:q(.08+(p.task?.held?.14:0),.36,-.15)}
  }
  return heldPose(p)
}

function heldPose(p:Player):PanCover{
  const lean=leanPose(p.lean),prone=p.stance==='prone'
  const pitch=clamp(p.pitch,-.5,.5)
  const stride=Math.min(1,Math.hypot(p.vx,p.vz)/3.5)*Math.sin(2.4*(p.x+p.z))
  const grip=new Vector3(.178+lean.arm,height(p)-lean.lower-(prone?.392:.495)+.036*stride,prone?-.632:-.438-.045*stride)
  grip.y+=Math.sin(pitch)*.385
  grip.y=Math.max(.16,grip.y)
  const rotation=q(-.77+pitch*.71+.083*stride,.24,-.13+lean.roll*.3)
  if(p.melee?.id==='pan'&&!p.task&&p.motion==='ground'){
    const t=1-p.melee.time/p.melee.duration
    const weight=smoothstep(t,0,.18)*(1-smoothstep(t,.6,1))
    const g=panSweep(smoothstep(t,.18,.57))
    grip.lerp(new Vector3(lean.arm+g.x,height(p)-lean.lower-.33+g.y,g.z-(prone?.49:.1)),weight)
    rotation.slerp(q(g.tilt,.28,g.roll),weight)
  }
  return {held:true,grip,rotation}
}

// Transform the segment once, reject misses against a tight sphere, and
// resolve both faces of the actual lathed triangles. No enlarged body boxes.
const local=new Ray(),center=new Vector3(0,bowlOffset,0)
const point=new Vector3(),inverse=new Quaternion()
let shell:Vector3[]|undefined
function triangles(){
  const geometry=panBowl()
  const vertices=geometry.getAttribute('position')
  const points=Array.from({length:vertices.count},(_,i)=>new Vector3().fromBufferAttribute(vertices,i))
  const faces=Array.from(geometry.index!.array,index=>points[index])
  geometry.dispose()
  return faces
}
export function panDistance(ray:Ray,pan:PanCover,limit=Infinity){
  inverse.copy(pan.rotation).invert()
  local.copy(ray)
  local.origin.sub(pan.grip).applyQuaternion(inverse)
  local.direction.applyQuaternion(inverse)
  if(local.distanceSqToPoint(center)>.128**2)return Infinity
  const faces=shell??=triangles()
  let nearest=Infinity
  for(let i=0;i<faces.length;i+=3){
    if(!local.intersectTriangle(faces[i],faces[i+1],faces[i+2],false,point))continue
    const d=local.origin.distanceTo(point)
    if(d<limit&&d<nearest)nearest=d
  }
  return nearest
}
