import type {Player} from '@rift/game'

const angle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const cap=(n:number,range:number)=>Math.max(-range,Math.min(range,n))

/** Spectator-only presentation filter. The bot's actual look/aim is untouched. */
export class BotView {
  private last=''
  private yaw=0
  private pitch=0

  sample(p:Player,enabled:boolean,seconds:number){
    // Airborne camera already has a phase-specific follow model. Do not
    // double-filter it, other humans, or any locally controlled view.
    if(!enabled||!p.bot||!p.alive||p.motion!=='ground'){
      this.last=''
      return p
    }
    if(this.last!==p.id||seconds<=0||seconds>.15){
      this.last=p.id
      this.yaw=p.yaw
      this.pitch=p.pitch
    }else{
      const yawError=angle(p.yaw,this.yaw)
      this.yaw=p.yaw+cap(yawError*Math.exp(-seconds*13),.19)
      this.pitch=p.pitch+cap((this.pitch-p.pitch)*Math.exp(-seconds*11),.12)
    }
    return {yaw:this.yaw,pitch:this.pitch}
  }
}
