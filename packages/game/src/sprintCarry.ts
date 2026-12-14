import type {Player} from './types.js'

export const SPRINT_STOP_SECONDS=.19
export const CROUCH_PAIR_SECONDS=.26
export const CROUCH_CARRY_SECONDS=.17

// Presentation follows the actual movement state, not a physical Shift key,
// which can also be used for focus, swimming or piloting.
export function sprintCarry(p:Player){
  return p.alive&&!p.down&&!p.car&&!p.launched&&p.motion==='ground'&&
    (p.sprint||!!p.sprintStop&&Math.hypot(p.vx,p.vz)>2.85)
}

export function resetStride(p:Player){
  delete p.stanceShift
  delete p.sprintStop
  delete p.crouchWindow
  delete p.crouchCarry
}
