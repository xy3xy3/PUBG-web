import {clamp} from './events.js'
import {hasRoadTires} from './vehicles.js'
import type {Car} from './types.js'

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

// Only a deliberate cut during the first part of a rollover can reverse
// it. Coasting with the engine off before impact is not a recovery.
export function stepRoadRoll(c:Car,dt:number){
  const angle=c.flip??0,amount=Math.abs(angle)
  if(c.recovering&&c.engineOff&&hasRoadTires(c)&&amount<Math.PI/2){
    const rest=Math.max(0,amount-dt*Math.min(3.1,.18+amount*6))
    if(rest){c.flip=Math.sign(angle)*rest;return}
    c.flip=0
    c.tiltTime=0
  }else c.flip=Math.sign(angle)*Math.min(Math.PI,amount+dt*3.65)
  delete c.recovering
}

// A short application of the service brake before a crest still settles
// the suspension after release. It does not add traction or change speed.
export function crestResponse(c:Car,footBrake:boolean,dt:number){
  if(!hasRoadTires(c))return 0
  const remaining=footBrake&&c.speed>8?1.02:(c.crestBrake??0)-dt
  if(remaining<=0||c.speed<=3){
    if(c.crestBrake!==undefined)delete c.crestBrake
    return 0
  }
  c.crestBrake=remaining
  return .096*ease(remaining/.36)*ease((c.speed-3)/5)
}
