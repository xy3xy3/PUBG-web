import {items,type Player} from '@rift/game'
import {t} from './i18n.js'

// The inventory replaces the modal and blurs the whole HUD. Keep one timer
// beside both: Tab can then neither move it nor restart a second clock.
export function initMedicineTimer(){
  const previous=document.getElementById('inventoryMedicine')
  if(previous){previous.hidden=true;return}
  document.getElementById('overlay')!.insertAdjacentHTML('afterend',`
    <div id="inventoryMedicine" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29"/>
        <circle cx="32" cy="32" r="29" pathLength="100"/>
      </svg>
      <b></b><div><span></span><small><kbd></kbd> ${t('Cancel')}</small></div>
    </div>`)
}

export function updateInventoryMedicine(p:Player|undefined,cancel:string){
  const meter=document.getElementById('inventoryMedicine')!
  const task=p?.task
  if(!p?.alive||p.down||!task||!(task.kind==='heal'||task.kind==='boost')||!(task.time>0&&task.duration>0)){
    if(!meter.hidden)meter.hidden=true
    return false
  }
  const label=t(task.target&&items[task.target]?.name||task.kind)
  const time=(Math.ceil(task.time*10-1e-7)/10).toFixed(1)
  const percent=String(Math.max(0,Math.min(100,Math.floor(100*(1-task.time/task.duration)))))
  if(meter.getAttribute('aria-label')!==label){
    meter.setAttribute('aria-label',label)
    meter.querySelector('span')!.textContent=label
  }
  const reading=meter.querySelector('b')!,key=meter.querySelector('kbd')!
  if(reading.textContent!==time){
    reading.textContent=time
    meter.setAttribute('aria-valuetext',time+' s')
  }
  if(key.textContent!==cancel)key.textContent=cancel
  if(meter.getAttribute('aria-valuenow')!==percent){
    meter.setAttribute('aria-valuenow',percent)
    meter.style.setProperty('--progress',percent)
  }
  if(meter.hidden)meter.hidden=false
  return true
}
