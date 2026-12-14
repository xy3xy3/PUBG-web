import {items,type Player} from '@rift/game'
import {t} from './i18n.js'

// The inventory blurs the entire HUD. Paint this one local timer in the
// dialog instead, so the rest of the HUD stays underneath the item lists.
export const medicineTimer='<div id="inventoryMedicine" role="progressbar" hidden><span></span><b></b><i></i></div>'

export function updateInventoryMedicine(p:Player){
  const meter=document.getElementById('inventoryMedicine')
  if(!meter)return
  const task=p.task
  if(!p.alive||p.down||!task||!['heal','boost'].includes(task.kind)||!(task.time>0&&task.duration>0)){
    if(!meter.hidden)meter.hidden=true
    return
  }
  const label=t(task.target&&items[task.target]?.name||task.kind)
  const time=task.time.toFixed(1)+' s'
  const percent=String(Math.max(0,Math.min(100,Math.floor(100*(1-task.time/task.duration)))))
  if(meter.getAttribute('aria-label')!==label){
    meter.setAttribute('aria-label',label)
    meter.children[0].textContent=label
  }
  if(meter.children[1].textContent!==time)meter.children[1].textContent=time
  if(meter.getAttribute('aria-valuenow')!==percent){
    meter.setAttribute('aria-valuenow',percent)
    meter.style.setProperty('--progress',percent+'%')
  }
  if(meter.hidden)meter.hidden=false
}
