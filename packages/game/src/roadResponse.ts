import {clamp} from './events.js'

const ease=(x:number)=>{
  const t=clamp(x,0,1)
  return t*t*(3-2*t)
}

// Build engine effort progressively before accounting for road load.
export function roadLaunchDrive(speed:number){
  return .44+.56*ease(speed/15)
}

// Only trim positive acceleration left after drag, uphill grade and tires.
// Keep the launch response, then taper the surplus and ease into the cap.
// The final 1 m/s² allowance lets the car actually reach it, not asymptote.
export function roadDriveTrim(speed:number,cap:number,surplus:number){
  if(surplus<=0)return 0
  const pull=surplus*(1-.55*ease((speed-3)/11))
  const approach=1+.4*Math.max(0,cap-speed)
  return surplus-Math.min(pull,approach)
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
