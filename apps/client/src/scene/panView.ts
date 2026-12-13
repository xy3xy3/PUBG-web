import {Matrix4,Quaternion,Vector3,type Group,type PerspectiveCamera} from 'three'
import {type PanCover,type Player,type State} from '@rift/game'
import {foregroundGrip} from './throwVisual.js'

const up=new Vector3(0,1,0)

// The foreground pass and the world use different focal lengths. Map the
// entire prop, not just its handle: every point on the rim must project to
// the same pixel as the world mesh. Keep the glove on the existing grip plane.
export function foregroundPan(s:State,p:Player,pan:PanCover,model:Group,world:PerspectiveCamera,view:PerspectiveCamera){
  const yaw=new Quaternion().setFromAxisAngle(up,-p.yaw)
  const grip=pan.grip.clone().applyQuaternion(yaw).add(p)
  const point=foregroundGrip(s,grip,world,view)
  if(!point)return false
  const scale=point.z/grip.applyMatrix4(world.matrixWorldInverse).z
  const a=world.projectionMatrix.elements,b=view.projectionMatrix.elements
  model.position.copy(point)
  model.quaternion.copy(world.quaternion).invert().multiply(yaw).multiply(pan.rotation)
  model.matrixAutoUpdate=false
  model.matrix.makeScale(scale*a[0]/b[0],scale*a[5]/b[5],scale)
    .multiply(new Matrix4().makeRotationFromQuaternion(model.quaternion)).setPosition(point)
  model.matrixWorldNeedsUpdate=true
  return true
}
