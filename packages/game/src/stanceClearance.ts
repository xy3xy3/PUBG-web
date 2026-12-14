import {clear,height} from './collision.js'
import {stanceBlend,type StanceWeights} from './stance.js'
import type {Player,State} from './types.js'

// Movement may enter a low opening immediately after the authoritative
// crouch/prone input. Outside cover use the shared animation unchanged;
// inside it, fold the camera and rendered model together before they clip.
export function clearanceStance(s:State,p:Player):StanceWeights {
  const pose=stanceBlend(p)
  if(p.motion!=='ground'||p.down||!p.stanceTransition&&!p.stanceVisual)return pose
  const cap=height(p)
  const visual=1.82*pose.stand+1.26*pose.crouch+.65*pose.prone
  if(visual<=cap+.02)return pose
  const tr=p.stanceTransition
  const from=tr?1.82-.56*tr.crouch-1.17*tr.prone:1.82
  // Use the initial height throughout descent. Otherwise a later, lower
  // frame can suddenly fit and stand part way back up under the same roof.
  if(clear(s,p.x,p.y,p.z,Math.max(from,visual)+.06,.34))return pose
  const crouch=+(p.stance==='crouch'),prone=+(p.stance==='prone')
  return {stand:1-crouch-prone,crouch,prone}
}
