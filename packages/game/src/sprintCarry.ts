import {guns} from './items.js'
import type {Player} from './types.js'

export const SPRINT_STOP_SECONDS=.24
export const CROUCH_PAIR_SECONDS=.26
export const CROUCH_CARRY_SECONDS=.17

// Presentation follows the actual movement state, not a physical Shift key,
// which can also be used for focus, swimming or piloting.
export function sprintCarry(p:Player){
  return p.alive&&!p.down&&!p.car&&!p.launched&&p.motion==='ground'&&
    (p.sprint||!!p.sprintStop&&Math.hypot(p.vx,p.vz)>2.85)
}

export function canSprintFire(p:Player){
  if(!p.sprint||!p.alive||p.down||p.car||p.launched||p.motion!=='ground'||p.task||p.aim!=='hip'||p.slot<1||p.slot>3)return false
  const w=p.slots[p.slot],g=w&&guns[w.id]
  return !!g?.mag&&g.category!=='Utility'
}

export function resetStride(p:Player){
  delete p.stanceShift
  delete p.sprintStop
  delete p.crouchWindow
  delete p.crouchCarry
}
