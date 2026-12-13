import {clamp} from './events.js'

// Compact island rules; PUBG 42.1 is the pacing/exposure reference, not a literal timing port.
export const BLUE_ZONE_REVEAL_TIME=16
export const BLUE_ZONE_PHASES:ReadonlyArray<Readonly<{radius:number;wait:number;shrink:number;dps:number}>>=[
  {radius:300,wait:41,shrink:47,dps:.75},
  {radius:205,wait:14,shrink:17,dps:1.25},
  {radius:138,wait:14,shrink:17,dps:2.5},
  {radius:90,wait:14,shrink:18,dps:4},
  {radius:57,wait:14,shrink:13,dps:6},
  {radius:33,wait:11,shrink:10,dps:8},
  {radius:17,wait:7,shrink:11,dps:11},
  {radius:7,wait:5,shrink:10,dps:15},
  {radius:0,wait:5,shrink:16,dps:18},
]
const ends=BLUE_ZONE_PHASES.reduce<number[]>((all,p)=>[...all,(all.at(-1)??BLUE_ZONE_REVEAL_TIME)+p.wait+p.shrink],[])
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
  if(elapsed<BLUE_ZONE_REVEAL_TIME){
    const current=circle(INITIAL_RADIUS)
    return {phase,closing:false,done:false,pending:true,current,next:current,
      seconds:Math.ceil(BLUE_ZONE_REVEAL_TIME-elapsed),dps:BLUE_ZONE_PHASES[0].dps}
  }
  const p=BLUE_ZONE_PHASES[phase]
  if(!p){
    const final=circle(0)
    return {phase,closing:false,done:true,current:final,next:final,seconds:0,dps:FINAL_DPS}
  }
  const age=elapsed-(ends[phase-1]??BLUE_ZONE_REVEAL_TIME)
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
