import type {zonePlan} from '@rift/game'
import {t} from './i18n.js'

// A single brief cue on the five-second tick, not a second countdown.
// Once interrupted by a menu or a more important warning, don't replay it.
export class ZoneNotice{
  private match=''
  private last=-1
  private visible=false
  read(match:string,plan:ReturnType<typeof zonePlan>,blocked:boolean){
    if(match!==this.match){
      this.match=match
      this.last=-1
      this.visible=false
    }
    const {phase,pending,closing,done,seconds}=plan
    if(pending||closing||done||seconds!==5||phase<this.last){
      if(!pending&&(closing||done||seconds<5))this.last=Math.max(this.last,phase)
      this.visible=false
      return ''
    }
    if(phase>this.last){
      this.last=phase
      this.visible=true
    }
    if(blocked)this.visible=false
    return this.visible?t('Zone shrinks in {0}s',seconds):''
  }
}
