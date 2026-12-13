import {guns} from './items.js'
import type {Player} from './types.js'

// Use one waterline for breath, sound, rescue and the surface loadout.
export const SUBMERGED_Y=-1.78
export const MAX_AIR=15
// Vehicle positions are derived from the seated eye, 1.66 above the origin.
export const submerged=(p:Player)=>p.motion==='swim'?p.y<SUBMERGED_Y:p.motion==='drive'&&p.y+1.66<0
// Sample before movement in both fixed-step simulation and input replay.
// Health remains server-owned. Sight focus never touches this reserve.
export function remainingAir(p:Player,dt:number) {
  if(p.motion!=='swim'&&p.motion!=='drive')return MAX_AIR
  const air=p.air??MAX_AIR
  return submerged(p)?Math.max(0,air-dt):Math.min(MAX_AIR,air+dt*5)
}

export const hasSidearm=(p:Player)=>guns[p.slots[3]?.id??'']?.category==='Pistol'

// This is derived from the replicated pose, not a second inventory. Starting a
// dive hides the item immediately, before the head passes the waterline.
export function surfaceSidearm(p:Player){
  return p.motion==='swim' && p.alive && !p.down && !p.launched &&
    !submerged(p) && p.vy>=0 && p.slot===3 && hasSidearm(p) &&
    p.task?.kind!=='revive' && (p.aim==='ads' || Math.hypot(p.vx,p.vz)<.1)
}
