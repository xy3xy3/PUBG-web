import {clamp} from './events.js'
import type {BrMap} from './types.js'
import {world} from './world.js'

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
// These stretches of the graded north/south and east/west roads complement
// the open crossroads on every town pad. No terrain/solid scans in the HUD.
const lanes=[{x:-150,z:0},{x:150,z:0},{x:0,z:-184},{x:0,z:150}]
const STREET_RADIUS=57
function zoneRoute(seed:number,map:BrMap){
  const towns=world(map).places
  const monsoon=map==='sanhok'
  let n=Math.imul(seed^0x2746b5c3,0x9e3779b1)
  n^=n>>>16
  const roll=()=>((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296
  const i=Math.floor(roll()*(towns.length+(monsoon?0:lanes.length)))
  const town=towns[i], {x,z}=town??lanes[i-towns.length]
  // The port's north alley has a cargo gantry; use its east/west lane.
  const alongX=town?town.name==='Cinder Port'||roll()<.5:x!==0
  const along=(roll()*2-1)*(monsoon?20:24), across=(roll()*2-1)*1.5
  const arc=monsoon?40:56
  const bendX=(roll()*2-1)*arc, bendZ=(roll()*2-1)*arc
  return (radius:number)=>{
    // Maximum early travel is 296 + 56*sqrt(2) on Skeld and 323 +
    // 40*sqrt(2) on Monsoon, both below the 393 m shrink budget.
    // The final street shifts by <= hypot(24,1.5) over the last 57 m.
    // Even intermediate circles thus stay nested.
    if(radius>STREET_RADIUS){
      const t=(INITIAL_RADIUS-radius)/(INITIAL_RADIUS-STREET_RADIUS)
      // Stay on the east bank or turn north via a bridge. The longest
      // two-leg route is 380 m, inside the 393 m shrink budget.
      if(town?.name==='Drift'||town?.name==='Haven'||town?.name==='North Array'){
        const span=Math.abs(x),travel=t*(span+Math.abs(z))
        return {x:Math.sign(x)*Math.min(span,travel),z:Math.sign(z)*Math.max(0,travel-span),radius}
      }
      // Follow the spine bridges rather than drifting off their shoulders.
      if(!monsoon&&x===0)return {x:0,z:z*t,radius}
      const bend=t*(1-t)
      return {x:x*t+bendX*bend,z:z*t+bendZ*bend,radius}
    }
    const t=1-radius/STREET_RADIUS
    return {x:x+t*(alongX?along:across),z:z+t*(alongX?across:along),radius}
  }
}
export function zonePlan(seed:number,time:number,map:BrMap='br'){
  const clamped=Math.max(0,time)
  const second=Math.round(clamped)
  // Match server accumulator ticks to exact authored second boundaries.
  const elapsed=Math.abs(clamped-second)<1e-8?second:clamped
  const found=ends.findIndex(end=>elapsed<end)
  const phase=found<0?BLUE_ZONE_PHASES.length:found
  if(elapsed<BLUE_ZONE_REVEAL_TIME){
    const current={x:0,z:0,radius:INITIAL_RADIUS}
    return {phase,closing:false,done:false,pending:true,current,next:current,
      seconds:Math.ceil(BLUE_ZONE_REVEAL_TIME-elapsed),dps:BLUE_ZONE_PHASES[0].dps}
  }
  const circle=zoneRoute(seed,map)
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
