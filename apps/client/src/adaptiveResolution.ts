import type {FrameLimit} from './frameLimit.js'

// Change only the 3D render target, never the viewport, HUD or saved slider.
// Decisions use rendered RAF intervals, not the fixed simulation tick.
export class AdaptiveResolution {
  private limit?:FrameLimit
  private ceiling=0
  private steps=0
  private elapsed=0
  private frames=0
  private fastWindows=0
  private fastCallbacks=0

  reset(){
    this.limit=undefined
    this.steps=0
    this.elapsed=this.frames=this.fastWindows=this.fastCallbacks=0
  }

  sample(drawSeconds:number,limit:FrameLimit,scale:number,enabled:boolean,active:boolean){
    if(!enabled||limit!==this.limit||scale!==this.ceiling){
      this.reset()
      if(!enabled)return scale
      this.limit=limit
      this.ceiling=scale
      return scale
    }
    if(!active||!(drawSeconds>0&&drawSeconds<.25)){
      // Menus, background tabs and shader stalls aren't sustained GPU load.
      this.elapsed=this.frames=this.fastWindows=0
    }else{
      // A 90 FPS cap on a 60 Hz screen must not force a resolution drop.
      if(limit===90&&drawSeconds<1/80&&this.fastCallbacks<8)this.fastCallbacks++
      const target=limit===90&&this.fastCallbacks<8?60:limit
      this.frames++
      this.elapsed+=drawSeconds
      if(this.elapsed>=1.5){
        const achieved=this.frames/(this.elapsed*target)
        if(achieved<.84)this.steps=Math.min(3,this.steps+1)
        this.fastWindows=achieved>=.96?this.fastWindows+1:0
        if(this.fastWindows===4){
          this.steps=Math.max(0,this.steps-1)
          this.fastWindows=0
        }
        this.elapsed=this.frames=0
      }
    }
    // The existing manual range is 40–150%. Never override its lower bound.
    return Math.max(.4,scale*(1-this.steps/10))
  }
}
