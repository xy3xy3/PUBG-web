import {clamp} from './events.js'
import {hasRoadTires} from './vehicles.js'
import type {Car,Input} from './types.js'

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

// Positive local Z rotation drops the left side. Forward presses toward
// the falling side; reverse presses away when already propped up on it.
// Keep the chosen direction valid on the way back through the other band,
// but never turn a released key or a settled roof into a powered rescue.
const earlyTip=.2,sideTip=1.12,pastSide=1.9
function rollInput(c:Car,i:Input|undefined,angle:number){
  const amount=Math.abs(angle)
  if(!i||i.brake||c.handbrake||c.engineOff||amount>=pastSide)return
  // At least one low-side hub must still carry a wheel (FL/FR/RL/RR).
  const lowSide=angle>0?0b0101:0b1010
  if(((c.missingTires??0)&lowSide)===lowSide)return
  const toward=-Math.sign(angle)*i.moveX
  if(i.moveZ>.45&&toward>.45&&amount<sideTip&&(amount>=earlyTip||c.rollAssist===1))return 1
  if(i.moveZ<-.45&&toward<-.45&&(amount>=sideTip||c.rollAssist===-1))return -1
}

export function stepRoadRoll(c:Car,dt:number,input?:Input){
  const angle=c.flip??0,amount=Math.abs(angle)
  const wide=hasRoadTires(c)
  // Only a deliberate cut before reaching the side; coasting is not a save.
  const cut=wide&&c.recovering&&c.engineOff&&amount<Math.PI/2
  const assist=wide&&rollInput(c,input,angle)
  if(!cut)delete c.recovering
  if(assist)c.rollAssist=assist
  else delete c.rollAssist
  if(cut||assist){
    const rest=Math.max(0,amount-dt*Math.min(3.1,.18+amount*6))
    if(rest){c.flip=Math.sign(angle)*rest;return}
    c.flip=0
    c.tiltTime=0
    delete c.recovering
    delete c.rollAssist
  }else{
    // Briefly ease onto the side, then commit to the normal rollover.
    const rate=wide&&amount>=sideTip&&amount<pastSide?2.5:3.65
    c.flip=Math.sign(angle)*Math.min(Math.PI,amount+dt*rate)
  }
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
