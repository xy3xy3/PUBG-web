import {clamp} from './events.js'
import {spendFuel} from './fuel.js'
import type {Car,Input} from './types.js'
import {hasRoadTires} from './vehicles.js'

// An arcade head start, not a stored velocity. It can bring the low-speed
// engine curve up to normal full effort, never bypass grip, drag or the cap.
export function launchAssist(c:Car,driver:string|undefined,i:Input|undefined,throttle:number,dt:number){
  const stage=c.launch
  if(!stage&&!i?.brake)return 0
  if(!driver||!hasRoadTires(c)||!i?.sprint||throttle<.95||c.handbrake||c.airborne||c.speed<0){
    if(stage)delete c.launch
    return 0
  }
  if(i.brake&&c.speed===0){
    spendFuel(c,throttle,dt)
    const held=stage?.driver===driver&&stage.elapsed===undefined?stage.held:0
    // Replace the value rather than mutating a snapshot shared by prediction.
    if(c.fuel)c.launch={driver,held:Math.min(1.2,held+dt)}
    else delete c.launch
    return 0
  }
  if(!stage)return 0
  const elapsed=stage.elapsed??0
  if(i.brake||stage.driver!==driver||stage.held+1e-8<.4||elapsed>=1.1||c.speed>=11||
     (elapsed===0?c.speed!==0:c.speed===0)){
    delete c.launch
    return 0
  }
  c.launch={...stage,elapsed:elapsed+dt}
  return .15*(stage.held/1.2)*clamp((1.1-elapsed)/.45,0,1)*clamp((11-c.speed)/4,0,1)
}
