import {MathUtils} from 'three'

/** Presentation only: look input and authoritative flight heading stay untouched. */
export class AerialCamera {
  private turn=0
  private correction=0
  private approach=0
  private opening=0
  private inChute=false

  sample(chute:boolean,turn:number,clearance:number,deploy:number,elapsed:number,reset=false){
    const dt=Math.max(0,Math.min(.16,elapsed))
    const opening=chute?MathUtils.smoothstep(deploy,0,1):0
    // Smooth over roof edges; do not make the camera jump with the floor probe.
    const approach=chute?1-MathUtils.smoothstep(clearance,1.4,5.5):0
    if(reset){
      this.approach=approach
      this.correction=0
      this.opening=opening
      this.turn=turn
      this.inChute=chute
    }else{
      if(chute&&this.inChute){
        const delta=MathUtils.euclideanModulo(this.turn-turn+Math.PI,2*Math.PI)-Math.PI
        this.correction=MathUtils.clamp(this.correction+delta,-.13,.13)
      }
      // Follow short steering pulses without carrying the previous turn
      // through a reversal. Free-look yaw is added outside this filter.
      // When the chute ends, the control system already transfers the
      // wing heading into mouse yaw. Only the small display error survives.
      this.correction=MathUtils.damp(this.correction,0,chute?25:17,dt)
      this.approach=MathUtils.damp(this.approach,approach,7,dt)
      this.opening=MathUtils.damp(this.opening,opening,chute?15:8,dt)
      this.turn=turn
      this.inChute=chute
    }
    return {turn:turn+this.correction,approach:this.approach,opening:this.opening}
  }
}

/** Keep the initial downward composition without attenuating free look.
 * The offset belongs to the camera only; it is not part of flight input. */
export function aerialPitch(pitch:number,opening:number,freeLookPitch=0,approach=0){
  const flightPitch=pitch-freeLookPitch
  // A dive may look almost vertically down, but after inflation the wing
  // would mask the pilot from directly above. Keep that angle for free look.
  const dive=-.48+flightPitch*(flightPitch<0?.58:.71)
  const glide=-.24+flightPitch*(flightPitch<0?.32:.72)-.15*approach*MathUtils.smoothstep(flightPitch,-1.5,0)
  return MathUtils.clamp(MathUtils.lerp(dive,glide,opening)+freeLookPitch,-1.49,1.18)
}

/** Frame relative to the horizon, not world height. A world-up pivot loses
 * its entire vertical offset looking straight down. Pull back early enough
 * to follow the rising fabric, then ease in for the last few metres. */
export function aerialArm(aspect:number,pitch:number,opening:number,approach:number){
  const steep=MathUtils.smoothstep(-pitch,.5,1.35)
  const fall=Math.max(4.1+steep,2.5/aspect)
  // A banked tip can sweep both outwards and towards the viewer.
  const wingRoom=9.4+.95*MathUtils.smoothstep(aspect,.7,1.05)
  const glide=Math.max(8.6+.6*steep-approach,wingRoom/aspect)
  const back=MathUtils.lerp(fall,glide,opening*(2-opening))
  const lift=back*MathUtils.lerp(.16-.04*steep,.16+.04*approach,opening)
  return {back,lift}
}

/** A camera that has made a full orbit is already back at its heading. */
export function returnLookYaw(offset:number,elapsed:number){
  if(Math.abs(offset)>Math.PI)offset=MathUtils.euclideanModulo(offset+Math.PI,2*Math.PI)-Math.PI
  return offset*Math.exp(-Math.max(0,elapsed)*16)
}

export function flightLookAvailable(motion:string){
  return motion==='plane'||motion==='fall'||motion==='chute'
}
