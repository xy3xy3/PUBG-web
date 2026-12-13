import * as T from 'three'
import {MELEE_IDS,throwables,throwOrigin,trace,type Player,type State,type Vec} from '@rift/game'

export function preparingThrow(p:Player){
  const t=p.task
  if(!t||!p.alive||p.down||p.car)return false
  if(t.kind==='cook')return p.slot===5
  return t.kind==='meleeThrow'&&p.slot===4&&p.motion==='ground'&&
    t.target===p.slots[4]?.id&&MELEE_IDS.some(id=>id===t.target)
}

// Sample the same release point as the game, even when a wall shortens the
// reach. Only rotate the held item; translation would split the palm and arc.
export function throwPose(s:State,p:Player){
  const t=p.task
  if(!t||!p.alive||p.down||p.car||p.motion!=='ground')return
  const ready=preparingThrow(p)
  if(!ready&&!(t.kind==='throw'&&t.target&&
    (p.slot===0&&MELEE_IDS.some(id=>id===t.target)||p.slot===5&&throwables.includes(t.target))))return
  const elapsed=ready?0:1-t.time/t.duration
  const weight=1-T.MathUtils.smoothstep(elapsed,0,1)
  const turn=ready?(t.held?.14:0):.14*weight-.8*Math.sin(elapsed*Math.PI)
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(.08+turn,.36,-.15))
  return {origin:throwOrigin(s,p),rotation,weight,ready}
}

// The foreground pass clears scene depth and uses a different FOV. Project
// through both cameras, not a fixed screen offset, and never draw through cover.
export function foregroundGrip(s:State,origin:Vec,world:T.PerspectiveCamera,view:T.PerspectiveCamera){
  const point=new T.Vector3().copy(origin)
  if(trace(s,world.position,origin)+.001<world.position.distanceTo(point))return
  point.project(world)
  if(!Number.isFinite(point.z)||point.z< -1||point.z>1)return
  const depth=.64
  const height=depth*Math.tan(T.MathUtils.degToRad(view.fov)*.5)/view.zoom
  return point.set(point.x*height*view.aspect,point.y*height,-depth)
}
