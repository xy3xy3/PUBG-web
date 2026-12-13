import {sighted,type Player} from '@rift/game'

// A small, local crop for the two basic HUD sights (1.6× → 1.8×).
// Use the simulation's envelope on the way in AND out, including exhaustion.
// Never change the installed lens, reticle mode or persistent zoom setting.
export function focusZoom(p:Player|undefined,base:number){
  if(base>=2||!p?.focus?.blend||!sighted(p))return base
  const mods=p.slots[p.slot]!.mods
  return mods.includes('dot')||mods.includes('holo')?base*(1+.125*p.focus.blend):base
}
