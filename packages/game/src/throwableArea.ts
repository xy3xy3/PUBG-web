// Virtual game field sizes (not real-world projectile or exposure data).
export const fragRadius=10
const fragCoreRadius=8.5
export const zoneRadius=10,zoneExpandSec=5,zoneHoldSec=5,zoneCollapseSec=5
export const zoneSeconds=zoneExpandSec+zoneHoldSec+zoneCollapseSec
export const fireStartRadius=2.5,fireOpenRadius=4,fireWoodRadius=5
export const fireSeconds=6,fireGrowSec=1.5
const fraction=(x:number)=>Math.max(0,Math.min(1,x))

export function fragDamage(distance:number){
  // Preserve the old close-range cap and fade the outer part to zero.
  return 145*fraction((fragCoreRadius-distance)/5)+5*fraction((fragRadius-distance)/(fragRadius-fragCoreRadius))
}
export function throwableZoneRadius(secondsLeft:number){
  const left=Math.max(0,Math.min(zoneSeconds,secondsLeft))
  return zoneRadius*Math.min(1,(zoneSeconds-left)/zoneExpandSec,left/zoneCollapseSec)
}
export function flameRadius(secondsLeft:number,wood:boolean){
  return fireStartRadius+fraction((fireSeconds-secondsLeft)/fireGrowSec)*((wood?fireWoodRadius:fireOpenRadius)-fireStartRadius)
}
