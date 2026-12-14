import {t} from './i18n.js'
import {el,modal,icon} from './ui.js'
import {accuracy,drillBest,drillMs,saveDrillBest,type RangeDrill,type DrillMode,type DrillScore} from './rangeDrill.js'
import './drillPanel.css'

const names={moving:'Moving target',popup:'Random pop-ups'}
const first=(s:DrillScore)=>s.firstMs===undefined?'—':s.firstMs+' ms'
const count=(s:DrillScore)=>s.hits+'/'+s.attempts
const details=(s:DrillScore)=>`${count(s)} · ${accuracy(s)}% · ${t('First hit')} ${first(s)}`

export function drillMenu(active:boolean,choose:(mode?:DrillMode)=>void){
  const panel=document.createElement('section')
  panel.className='drillMenu'
  panel.innerHTML=`<div><strong>${icon('Target',17)} ${t('30s challenges')}</strong><small>${t('Return to range with current gear. One trace per shot.')}</small></div>
    ${(['moving','popup'] as const).map(mode=>{
      const best=drillBest(mode)
      return `<button data-drill="${mode}">${t(names[mode])}<small>${t('Local best')} · ${best?best.hits:'—'}</small></button>`
    }).join('')}
    ${active?`<button data-drill="stop">${t('End challenge')}</button>`:''}`
  panel.querySelectorAll('button').forEach(button=>button.onclick=()=>{
    const mode=button.dataset.drill
    choose(mode==='moving'||mode==='popup'?mode:undefined)
  })
  el('overlay').querySelector('.bench')!.prepend(panel)
}

export function drillHud(drill:RangeDrill,time:number){
  let panel=el('drillStats')
  if(!panel){
    panel=document.createElement('div')
    panel.id='drillStats'
    el('hud').append(panel)
  }
  const ms=drill.elapsed(time)
  const status=ms<0?t('Ready in {0}',Math.ceil(-ms/1000)):
    Math.ceil((drillMs-ms)/1000)+'s · '+details(drill.score)
  const label=t(names[drill.mode])+'  /  '+status
  if(panel.textContent!==label)panel.textContent=label
}

export function finishDrill(drill:RangeDrill,retry:()=>void){
  const best=saveDrillBest(drill.mode,drill.score)
  modal(names[drill.mode],`<div class="drillResult">
      <strong>${drill.score.hits} ${t('Hits')}</strong>
      <p>${t('Accuracy')} ${accuracy(drill.score)}% (${count(drill.score)}) · ${t('First hit')} ${first(drill.score)}</p>
      <p>${icon('Trophy',16)} ${best===drill.score?t('New local best'):t('Local best')} · ${best?details(best):'—'}</p>
      <button id="retryDrill" class="primary">${icon('RotateCcw')} ${t('Try again')}</button>
      <button data-do="close">${t('Resume')}</button></div>`)
  el('retryDrill').onclick=retry
}
