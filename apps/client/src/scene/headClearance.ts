import {overhang,windowTrim} from './windowTrim.js'
import {solids,trace,type Player,type State} from '@rift/game'
import {Vector3,type Object3D} from 'three'

// Max distance from the neck's head attachment to a visible vertex of the
// hood and each shell. Rounded outward, so pitch and roll need no special case.
const radii=[.165,.22,.237,.26]

function sweep(state:State,from:Vector3,to:Vector3,radius:number){
  const length=from.distanceTo(to)
  if(length<1e-6)return false
  const free=trace(state,from,to,radius)
  if(free>=length)return false
  to.lerp(from,1-Math.max(0,free-.001)/length)
  return true
}

// The lip and narrow jambs project past the solid. Resolve only the
// horizontal overlap at this height; a head above the sill stays visible.
function clearTrim(state:State,point:Vector3,radius:number){
  let moved=false
  for(const b of solids(state,point.x,point.z,radius+overhang)){
    if(b.kind!=='sill')continue
    for(const trim of windowTrim(b)){
      const dy=Math.max(0,trim.y-point.y,point.y-trim.y-trim.h)
      if(dy>=radius)continue
      const dx=point.x-trim.x,dz=point.z-trim.z
      const x=Math.sign(dx)*Math.max(0,Math.abs(dx)-trim.w/2)
      const z=Math.sign(dz)*Math.max(0,Math.abs(dz)-trim.d/2)
      const d=x*x+z*z
      if(!d||d+dy*dy>=radius*radius)continue
      // Preserve lateral lean at a jamb: retract along the window normal.
      if((b.w>b.d&&z)||!x){
        point.z+=Math.sign(z)*Math.sqrt(radius*radius-dy*dy-x*x)-z
      }else{
        point.x+=Math.sign(x)*Math.sqrt(radius*radius-dy*dy-z*z)-x
      }
      moved=true
    }
  }
  return moved
}

// The gameplay lean is lateral, but the animated torso also pitches the
// head forward. Resolve those legs separately: a window in front should
// retract the extra bend without cancelling an unobstructed sideways lean.
// Operate in world space for every visible pilot, independent of camera/LOD.
export function fitHead(state:State,p:Player,chest:Object3D,head:Object3D,lateral:number){
  const radius=radii[p.helmet.level]??radii[3]
  const local=head.position.clone().applyQuaternion(chest.quaternion).add(chest.position)
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),y=p.y+local.y
  const start=new Vector3(p.x,y,p.z)
  const pivot=new Vector3(p.x+c*lateral,y,p.z+s*lateral)
  const desired=new Vector3(p.x+c*local.x-s*local.z,y,p.z+s*local.x+c*local.z)
  if(lateral)sweep(state,start,pivot,radius)
  const blocked=sweep(state,pivot,desired,radius)
  if(!clearTrim(state,desired,radius)&&!blocked)return
  const x=desired.x-p.x,z=desired.z-p.z
  local.set(c*x+s*z,local.y,c*z-s*x)
  head.position.copy(local.sub(chest.position).applyQuaternion(chest.quaternion.clone().invert()))
}
