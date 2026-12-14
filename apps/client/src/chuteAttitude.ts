import {MathUtils} from 'three'

// Presentation only. Sample with the same timing for each pilot and the
// observer's follow camera. Never delay look input or the actual flight path.
export class ChuteAttitude {
  private active=false
  private previous=0
  private previousLean=0
  private correction=0
  turn=0
  bank=0

  sample(chute:boolean,turn:number,bank:number,elapsed:number,reset=false,deploy=1){
    const dt=MathUtils.clamp(elapsed,0,.16)
    const lean=chute?2*MathUtils.smoothstep(bank,-1,1)-1:0
    if(reset||chute&&!this.active){
      this.correction=0
      this.bank=lean
    }else if(chute){
      // Pass a quarter of each heading change straight through for taps.
      // Follow the rest along the short arc and bound chase lag to 7.5°.
      const delta=MathUtils.euclideanModulo(this.previous-turn+Math.PI,2*Math.PI)-Math.PI
      this.correction=MathUtils.clamp((this.correction+.75*delta)*Math.exp(-12*dt),-.13,.13)
      // Deployment already limits the pilot's first turn. Keep that onset,
      // but soften the side-to-side changes once the canopy is carrying load.
      const response=7+28*(1-MathUtils.smoothstep(deploy,.72,1))
      const next=MathUtils.damp(this.bank,lean,response,dt)
      const step=3.6*dt // At 42° each way, a reversal takes at least half a second.
      // A released or reversed input can still be ahead of the displayed
      // lean. Do not keep tilting farther into the turn while it catches up.
      if((lean-this.previousLean)*(lean-this.bank)>=0){
        this.bank+=MathUtils.clamp(next-this.bank,-step,step)
      }
    }else{
      // At cut or touchdown the simulation transfers turn into player yaw.
      // Retain only the small residual and ease it out without unwinding.
      this.correction*=Math.exp(-17*dt)
      if(Math.abs(this.correction)<1e-7)this.correction=0
      this.bank=0
    }
    this.active=chute
    this.previous=turn
    this.previousLean=lean
    this.turn=turn+this.correction
    return this
  }
}
