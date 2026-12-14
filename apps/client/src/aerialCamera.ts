import {MathUtils} from 'three'

/** Presentation only: look input and authoritative flight heading stay untouched. */
export class AerialCamera {
  private turn=0
  private correction=0
  private roll=0
  private opening=0
  private inChute=false

  sample(chute:boolean,turn:number,bank:number,deploy:number,elapsed:number,reset=false){
    const dt=Math.max(0,Math.min(.16,elapsed))
    const opening=chute?MathUtils.smoothstep(deploy,0,1):0
    if(reset){
      this.roll=0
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
      this.roll=MathUtils.damp(this.roll,-MathUtils.clamp(bank,-1,1)*.018*opening,12,dt)
      this.opening=MathUtils.damp(this.opening,opening,chute?15:8,dt)
      this.turn=turn
      this.inChute=chute
    }
    return {turn:turn+this.correction,roll:this.roll,opening:this.opening}
  }
}

/** Keep the initial downward composition without attenuating free look.
 * The offset belongs to the camera only; it is not part of flight input. */
export function aerialPitch(pitch:number,opening:number,freeLookPitch=0){
  const flightPitch=pitch-freeLookPitch
  return MathUtils.clamp(
    MathUtils.lerp(-.48+.71*flightPitch,-.24+.72*flightPitch,opening)+freeLookPitch,
    -1.49,1.18)
}

/** A camera that has made a full orbit is already back at its heading. */
export function returnLookYaw(offset:number,elapsed:number){
  if(Math.abs(offset)>Math.PI)offset=MathUtils.euclideanModulo(offset+Math.PI,2*Math.PI)-Math.PI
  return offset*Math.exp(-Math.max(0,elapsed)*16)
}

export function flightLookAvailable(motion:string){
  return motion==='plane'||motion==='fall'||motion==='chute'
}
