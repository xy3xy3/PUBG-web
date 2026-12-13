import {hasMotor,hasRoadTires,fuelLevel,newTires,tireMax,type Car} from '@rift/game'
import {t} from './i18n.js'

export function vehicleMeters(car:Car){
  if(!hasMotor(car))return ''
  const max=tireMax(car)
  const tires=!hasRoadTires(car)?'':(car.tires??newTires(car)).map(hp=>{
    const state=hp===0?'flat':hp<max/2?'low':hp<max?'worn':''
    return `<i class="${state}" title="${hp}/${max}"></i>`
  }).join('')
  const fuel=Math.ceil(fuelLevel(car))
  return `<span class="fuelMeter" title="${t('Fuel')}" style="color:${fuel===0?'#ff775a':fuel<=15?'#ffbe44':'#eaf2f6'}">
    <svg viewBox="0 0 16 20" width="10" height="14" fill="currentColor" aria-hidden="true"><path d="M8 1C6 6 1 9 1 13a7 7 0 0 0 14 0C15 9 10 6 8 1Z"/></svg>${fuel}%
  </span>${tires?`<span class="tirePlan" role="img" aria-label="${t('Tire condition')}">${tires}</span>`:''}`
}
