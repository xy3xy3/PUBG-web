import {MathUtils} from 'three'
import {CROUCH_CARRY_SECONDS,type Player} from '@rift/game'

type Carry=Pick<Player,'crouchCarry'>
type RenderSample={slideSeconds?:number}

// The newest snapshot can be ahead of the displayed stride. Sample the
// existing countdown alongside stanceVisual without replacing gameplay state.
export function blendSlide(a:Carry,b:Carry,t:number,latest:Carry=b):RenderSample {
  if(!a.crouchCarry&&(!b.crouchCarry||t<=0))return latest.crouchCarry?{slideSeconds:0}:{}
  const start=a.crouchCarry??CROUCH_CARRY_SECONDS
  return {slideSeconds:MathUtils.lerp(start,b.crouchCarry??0,t)}
}

export function slideCarry(p:Player & RenderSample):number {
  return p.slideSeconds??p.crouchCarry??0
}

// A one-tick tap pair can reverse the ordinary crouch animation almost
// immediately. Keep one readable dip, never a second input or speed change.
export function slideDrive(p:Player & RenderSample):number {
  const remaining=slideCarry(p)
  if(!remaining||p.stance!=='stand'||p.motion!=='ground'||!p.alive||p.car||p.down||
    p.task||p.launched||p.aim!=='hip'||p.lean)return 0
  const forward=p.vx*Math.sin(p.yaw)-p.vz*Math.cos(p.yaw)
  return MathUtils.smoothstep(forward,.65,2.35)
}

// Foreground and camera accents subside before the trailing foot settles.
export function slideStep(p:Player & RenderSample):number {
  const phase=1-slideCarry(p)/CROUCH_CARRY_SECONDS
  const pulse=phase<.4?MathUtils.smoothstep(phase,0,.4):1-MathUtils.smoothstep(phase,.4,1)
  return .68*pulse*slideDrive(p)
}
