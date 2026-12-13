import type {Player,State} from './types.js'
import {distance} from './events.js'
import {reachable} from './collision.js'

// Share the same submersion threshold as the oxygen clock.
export const SUBMERGED_Y=-1.78
const stable=(p:Player)=>!p.launched && (p.motion==='ground' || p.motion==='swim' && p.y>=SUBMERGED_Y)

export function canRevive(s:State,helper:Player,ally:Player){
  return helper.alive && !helper.down && ally.alive && ally.down &&
    helper.team===ally.team && stable(helper) && stable(ally) &&
    distance(helper,ally)<2.5 && reachable(s,helper,ally,ally.motion==='swim'?1.3:.2)
}

// The existing replicated task is the only ownership/progress record.
// No secondary lock to clear when the helper is interrupted or disconnects.
export function reviverFor(s:State,ally:Player){
  return s.players.find(p=>p.task?.kind==='revive' && p.task.target===ally.id && canRevive(s,p,ally))
}

export function rescueTarget(s:State,helper:Player){
  let nearest:Player|undefined
  for(const ally of s.players){
    if(!canRevive(s,helper,ally) || reviverFor(s,ally))continue
    if(!nearest || distance(helper,ally)<distance(helper,nearest))nearest=ally
  }
  return nearest
}
