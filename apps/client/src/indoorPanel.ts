import {indoorRange} from '@rift/game'
import {t} from './i18n.js'
import {el,icon} from './ui.js'
import type {IndoorDistance,IndoorDrill} from './indoorDrill.js'

export function indoorMenu(active:IndoorDrill|undefined,choose:(d?:IndoorDistance)=>void){
  const section=document.createElement('section')
  section.className='drillMenu'
  section.innerHTML=`<div><strong>${icon('Target',17)} ${t('Indoor Range')}</strong><small>${t('Choose a distance to enter or clear the board.')}</small></div>`
  for(const d of indoorRange.distances){
    const b=document.createElement('button')
    b.textContent=d+' m'
    b.onclick=()=>choose(d)
    section.append(b)
  }
  if(active){
    const stop=document.createElement('button')
    stop.textContent=t('End indoor practice')
    stop.onclick=()=>choose()
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 100 100')
    svg.setAttribute('style','height:74px;width:74px;color:#ffce56')
    svg.setAttribute('role','img')
    svg.setAttribute('aria-label',t('Recent impacts'))
    svg.innerHTML='<circle cx="50" cy="50" r="48" fill="#173542" stroke="#9ee4d7"/><circle cx="50" cy="50" r="16" fill="none" stroke="#9ee4d7"/>'
    for(const {x,y} of active.points){
      const dot=document.createElementNS(svg.namespaceURI,'circle')
      dot.setAttribute('cx',String(50+48*x));dot.setAttribute('cy',String(50-48*y))
      dot.setAttribute('r','2');dot.setAttribute('fill','currentColor')
      svg.append(dot)
    }
    section.append(svg,stop)
  }
  el('overlay').querySelector('.bench')?.prepend(section)
}
export function indoorHud(run:IndoorDrill){
  let node=el('drillStats')
  if(!node){
    node=document.createElement('div')
    node.id='drillStats'
    el('hud').append(node)
  }
  const ratio=run.attempts?Math.round(100*run.hits/run.attempts):0
  const label=`${t('Indoor Range')} · ${run.distance} m · ${run.hits}/${run.attempts} · ${ratio}%`
  if(node.textContent!==label)node.textContent=label
}
