import {clamp} from './events.js'

// Compact island rules; PUBG 42.1 is the pacing/exposure reference, not a literal timing port.
export const BLUE_ZONE_PHASES:ReadonlyArray<Readonly<{radius:number;wait:number;shrink:number;dps:number}>>=[
  {radius:300,wait:30,shrink:40,dps:.75},
  {radius:205,wait:19,shrink:35,dps:1.25},
  {radius:138,wait:15,shrink:29,dps:2.5},
  {radius:88,wait:12,shrink:24,dps:4},
  {radius:54,wait:10,shrink:20,dps:6},
  {radius:30,wait:8,shrink:16,dps:9},
  {radius:13,wait:7,shrink:15,dps:13},
  {radius:0,wait:6,shrink:14,dps:18},
]
const ends=BLUE_ZONE_PHASES.reduce<number[]>((all,p)=>[...all,(all.at(-1)??0)+p.wait+p.shrink],[])
export const BLUE_ZONE_CLOSE_TIME=ends.at(-1)!
const INITIAL_RADIUS=450, FINAL_DPS=24
export function zonePlan(seed:number,time:number){
  const clamped=Math.max(0,time)
  const second=Math.round(clamped)
  // Match server accumulator ticks to exact authored second boundaries.
  const elapsed=Math.abs(clamped-second)<1e-8?second:clamped
  const found=ends.findIndex(end=>elapsed<end)
  const phase=found<0?BLUE_ZONE_PHASES.length:found
  const circle=(radius:number)=>{
    const drift=(1-radius/INITIAL_RADIUS)*36
    return {x:drift*Math.sin(seed),z:drift*Math.cos(seed),radius}
  }
  const p=BLUE_ZONE_PHASES[phase]
  if(!p){
    const final=circle(0)
    return {phase,closing:false,done:true,current:final,next:final,seconds:0,dps:FINAL_DPS}
  }
  const age=elapsed-(ends[phase-1]??0)
  const start=BLUE_ZONE_PHASES[phase-1]?.radius??INITIAL_RADIUS
  const closing=age>=p.wait
  const radius=start+(p.radius-start)*clamp((age-p.wait)/p.shrink,0,1)
  return {phase,closing,done:false,current:circle(radius),next:circle(p.radius),
    seconds:Math.ceil((closing?p.wait+p.shrink:p.wait)-age),dps:p.dps}
}

export const zoneMultiplier=(seconds:number)=>1+.05*clamp(seconds-8,0,30)
// Integral of the multiplier; this makes exposure ramp independent of tick subdivision.
const exposureArea=(seconds:number)=>{
  const ramp=clamp(seconds-8,0,30)
  return seconds+.025*ramp*ramp+1.5*Math.max(0,seconds-38)
}
export const zoneDamage=(dps:number,prior:number,dt:number)=>dps*(exposureArea(prior+dt)-exposureArea(prior))
