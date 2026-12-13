import {FOCUS_SECONDS,MAX_AIR,sighted,submerged,type Player} from '@rift/game'
import {short} from './controls.js'
import {esc} from './ui.js'
import {t} from './i18n.js'

// A single compound outline gives both lungs an identical, bottom-up fill.
const lungs='M11 7C8 5 2 13 2 21Q2 25 6 24L10 23Q12 22 12 19V10Q12 8 11 7ZM17 7C20 5 26 13 26 21Q26 25 22 24L18 23Q16 22 16 19V10Q16 8 17 7Z'
export const idleLungs=`<svg class="idleLungs" viewBox="0 0 28 28" aria-hidden="true"><path d="${lungs}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`
export function focusHud(p:Player,key:string|undefined){
  if(!p.focus||!p.alive||p.down||p.launched||p.task||p.motion!=='ground')return ''
  const {left,holding,locked}=p.focus
  // Continue showing recovery if the player lowers the sight.
  if(!sighted(p)&&!locked&&left>=FOCUS_SECONDS)return ''
  const percent=Math.round(100*left/FOCUS_SECONDS)
  const label=locked?t(left<FOCUS_SECONDS*.25?'Catching breath':'Release to reset'):
    holding?t('Holding breath'):left<FOCUS_SECONDS?t('Catching breath'):t('Hold breath')
  const hint=key&&!holding?' · '+esc(short(key)):''
  return lungMeter(percent,label+hint,locked?' spent':holding?' held':'')
}

export function oxygenHud(p:Player){
  const air=p.air??MAX_AIR
  if(!p.alive||p.motion!=='swim'&&!(p.motion==='drive'&&(submerged(p)||air<MAX_AIR)))return ''
  return lungMeter(Math.round(100*air/MAX_AIR),t('Air'),air<5?' oxygen spent':' oxygen')
}

function lungMeter(percent:number,label:string,style:string){
  return `<svg class="focusGauge${style}" viewBox="0 0 28 28" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
    <defs><linearGradient id="lungFill" x1="0" y1="1" x2="0" y2="0">
      <stop offset="${percent}%" stop-color="currentColor"/><stop offset="${percent}%" stop-color="#09151e" stop-opacity=".82"/>
    </linearGradient></defs>
    <path d="${lungs}" fill="url(#lungFill)" stroke="currentColor" stroke-width="1.6"/>
    <path d="M14 2v9m-6 5 6-5 6 5" stroke="currentColor" fill="none" stroke-linecap="round" stroke-width="2"/>
    <path d="M8 16l4-3.4m4 0 4 3.4" stroke="#10222b" fill="none" stroke-linecap="round" stroke-width="1.5"/>
  </svg>`
}
