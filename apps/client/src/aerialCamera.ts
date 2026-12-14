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
        this.correction=MathUtils.clamp(this.correction+delta,-.24,.24)
      }
      // When the chute ends, the control system already transfers the
      // wing heading into mouse yaw. Only the small display error survives.
      this.correction=MathUtils.damp(this.correction,0,chute?12:15,dt)
      this.roll=MathUtils.damp(this.roll,-MathUtils.clamp(bank,-1,1)*.018*opening,12,dt)
      this.opening=MathUtils.damp(this.opening,opening,chute?15:8,dt)
      this.turn=turn
      this.inChute=chute
    }
    return {turn:turn+this.correction,roll:this.roll,opening:this.opening}
  }
}
