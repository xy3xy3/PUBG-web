import type {Player} from '@rift/game'

// One continuous phase across waterline crossings and speed changes. The
// camera rig keeps both hands in sync even when the avatar rolls into a crawl.
export function swimCadence(p:Player){
  return p.sprint?1.12:Math.hypot(p.vx,p.vz)>.15?.79:.42
}

export function breastStroke(angle:number){
  const sweep=Math.sin(angle)
  return {
    reach:(1+Math.cos(angle))*.5,
    out:Math.max(0,sweep),
    recovery:Math.max(0,-sweep),
    // Heels tuck as the pull finishes, then kick out during hand recovery.
    tuck:(1-Math.cos(angle-.5))*.5
  }
}
