import {FOCUS_SECONDS,sighted,type Player} from '@rift/game'
import {short} from './controls.js'
import {esc} from './ui.js'
import {t} from './i18n.js'

const breathIcon='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 3v7m-5 5 5-5 5 5M9 9V7C6 6 2 14 2 19c0 3 7 1 7-1v-3m6-6V7c3-1 7 7 7 12 0 3-7 1-7-1v-3"/></svg>'

export function focusHud(p:Player,key:string|undefined){
  if(!sighted(p)||!p.focus)return ''
  const {left,holding,locked}=p.focus
  const percent=Math.round(100*left/FOCUS_SECONDS)
  const label=locked?t(left<FOCUS_SECONDS*.25?'Catching breath':'Release to reset'):
    holding?t('Holding breath'):t('Hold breath')
  const hint=key&&!holding?'<kbd>'+esc(short(key))+'</kbd> ':''
  return `<div class="focusGauge${locked?' spent':holding?' held':''}" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
    ${breathIcon}<span>${hint}${label}</span><b>${left.toFixed(1)} s</b><i style="width:${percent}%"></i>
  </div>`
}
