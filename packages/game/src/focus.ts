import type {Player} from './types.js'
import {tuning} from './balance.js'

// Local animation and stamina timings. The water oxygen meter is unrelated.
export const FOCUS_SECONDS=8
const recovery=1.25
const restart=FOCUS_SECONDS*.25

export function sighted(p:Player){
  return p.alive&&!p.down&&!p.launched&&!p.task&&!p.wallPose&&p.aim==='ads'&&
    p.motion==='ground'&&p.slot>=1&&p.slot<=3&&!!p.slots[p.slot]
}

// Only the simulation advances this clock, including local input replay. Replace
// rather than mutate the snapshot, so fractional movement previews are harmless.
export function updateFocus(p:Player,pressed:boolean,dt:number){
  const seen=sighted(p),prior=p.focus
  if(!seen&&!prior)return
  let left=prior?.left??FOCUS_SECONDS,locked=prior?.locked??false
  let holding=seen&&pressed&&!locked
  if(holding){
    left-=dt
    if(left<1e-8){left=0;locked=true;holding=false}
  }else{
    left=Math.min(FOCUS_SECONDS,left+dt*recovery)
    // Holding the key through recovery must never start another cycle.
    if(!pressed&&left+1e-8>=restart)locked=false
  }
  if(!seen&&!locked&&left>=FOCUS_SECONDS-1e-8){delete p.focus;return}
  const target=Number(holding)
  const blend=seen?target+((prior?.blend??0)-target)*Math.exp(-dt*11):0
  const time=seen?(prior?.time??0)+dt:0
  p.focus={left,locked,holding,blend,time}
}

const still={yaw:0,pitch:0} as const
// Angular offset only. Magnification comes from the camera projection; do not
// scale by zoom a second time, or accumulate this drift in the raw mouse pose.
export function focusSway(p:Player,modifier?:number){
  const f=p.focus
  if(!f?.time||!sighted(p))return still
  const scale=modifier??tuning(p.slots[p.slot]!).sway
  const a=scale*(1-.87*f.blend)*Math.min(1,f.time*5)
  return {
    yaw:a*(.00145*Math.sin(f.time*1.67)+.00044*Math.sin(f.time*3.35)),
    pitch:a*(.00215*Math.sin(f.time*2.11)+.00056*Math.sin(f.time*1.15))
  }
}
