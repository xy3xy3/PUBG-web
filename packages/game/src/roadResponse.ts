import {clamp} from './events.js'

const ease=(x:number)=>{
  const t=clamp(x,0,1)
  return t*t*(3-2*t)
}

// Progressive initial drive, but full drive at cruising speed. Scaling the
// full curve would lower top speed as it fights the existing quadratic drag.
export function roadLaunchDrive(speed:number){
  return .44+.56*ease(speed/15)
}

export function pedalLaunchDrive(speed:number){
  return .76+.24*ease(speed/5)
}

export function roadSteeringGain(speed:number,narrow=false){
  return 1/(1+(narrow?.014:.011)*speed**2)
}

export function steeringStep(from:number,target:number,speed:number,dt:number,engaged:boolean){
  const fast=ease(speed/30)
  const rate=!engaged?5-1.3*fast:from*target<0?5.2-1.15*fast:7.2-3.3*fast
  const next=from+(target-from)*(-Math.expm1(-rate*dt))
  return target===0&&Math.abs(next)<.001?0:next
}
