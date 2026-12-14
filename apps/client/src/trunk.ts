import {trunkCapacity,trunkWeight,vehicleSpec,type Car} from '@rift/game'
import {t} from './i18n.js'
import {esc,icon} from './ui.js'
import './trunk.css'

// Explicitly opt into tap-to-store. Ground discard always remains a separate
// target; an old menu must not redirect a drop into another passing vehicle.
export function trunkPanel(car:Car,entries:string,collapsed:boolean){
  const id=esc(car.id)
  const active=document.querySelector('#storeMode[aria-pressed=true]')?.getAttribute('data-car')===car.id
  const used=Number(trunkWeight(car).toFixed(2))
  return `<div class="trunk" data-target="trunk">
    <button id="storeMode" data-car="${id}" aria-pressed="${active}">${icon('CarFront',16)}
      <span>${t('Store in trunk')}</span>${icon('Check',16)}</button>
    <small class="lootTip">${t('Ctrl + drag: choose · Alt + right-click: take half')}</small>
    <details class="lootSource" data-source="${id}" ${collapsed?'':'open'}>
      <summary><b>${used} / ${trunkCapacity(car)}</b>${t(vehicleSpec(car).name)} · ${t('Trunk')}</summary>
      ${entries||`<p class="inventory-empty">${t('Empty')}</p>`}
    </details>
  </div>`
}
