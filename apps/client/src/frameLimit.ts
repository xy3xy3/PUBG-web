export const frameLimits=[30,60,90] as const
export type FrameLimit=typeof frameLimits[number]
export const defaultFrameLimit:FrameLimit=60

export function isFrameLimit(value:unknown):value is FrameLimit{
  return value===30||value===60||value===90
}

// RAF is still the display clock. Advance the deadline by whole intervals to
// avoid rounding 90 FPS down to 60 on a 120 Hz display or drifting on 59.94 Hz.
// At most one draw per callback, even after a stall.
export class FrameLimiter {
  private last?:number
  private next=0
  private limit?:FrameLimit
  reset(){this.last=undefined}
  sample(now:number,limit:FrameLimit):number|undefined{
    const interval=1000/limit
    const last=this.last
    if(last===undefined||this.limit!==limit||now<last||now-last>250){
      this.limit=limit
      this.last=now
      this.next=now+interval
      return last===undefined?0:Math.max(0,Math.min(.25,(now-last)*.001))
    }
    const epsilon=.25 // sub-millisecond RAF timestamp rounding, not a second draw
    if(now+epsilon<this.next)return
    this.next+=interval*(1+Math.floor((now+epsilon-this.next)/interval))
    this.last=now
    return (now-last)*.001
  }
}
