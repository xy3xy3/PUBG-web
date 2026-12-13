import {newTires,tireMax,type Car} from '@rift/game'
import {t} from './i18n.js'

export function vehicleMeters(car:Car){
  const max=tireMax(car)
  const tires=(car.tires??newTires(car)).map(hp=>{
    const state=hp===0?'flat':hp<max/2?'low':hp<max?'worn':''
    return `<i class="${state}" title="${hp}/${max}"></i>`
  }).join('')
  return `<span class="tirePlan" role="img" aria-label="${t('Tire condition')}">${tires}</span>`
}
