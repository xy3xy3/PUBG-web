import {zoomRange,type Weapon} from '@rift/game'

type Range=NonNullable<ReturnType<typeof zoomRange>>
// Original HUD artwork, in a 1,000-unit square. The glass is empty in the
// middle: both the reticle and the dial readout sit above the same world view.
const frames={
  2:{glass:397,rim:445,accent:'#83f5c2',mark:'M-29-8a30 30 0 0 1 58 0 M-29 8a30 30 0 0 0 58 0 M-54 0h15 M39 0h15'},
  3:{glass:384,rim:470,accent:'#ff9361',mark:'M-19 9l19-14 19 14 M-41-12v24 M41-12v24 M0 22v20'},
  4:{glass:375,rim:485,accent:'#ffb45a',mark:'M-21-13v-8h8 M13-21h8v8 M-21 13v8h8 M13 21h8v-8'},
  6:{glass:366,rim:491,accent:'#ffc669',mark:'M-26 0h15 M11 0h15 M0-26v15 M0 11v15'},
  8:{glass:357,rim:507,accent:'#85e5e1',mark:'M-13 0l13-13 13 13-13 13Z'}
}

function dial(range:Range,zoom:number){
  const n=range.max-range.min
  const dots=Array.from({length:n+1},(_,i)=>
    `<rect x="${(i-n/2)*14-5}" y="11" width="10" height="5" fill="${i+range.min===zoom?'currentColor':'#728187'}"/>`)
  return `<g transform="translate(227 220)">
    <rect x="-46" y="-36" width="92" height="${n?61:47}" rx="7" fill="#071215b8"/>
    <text y="1" fill="currentColor" text-anchor="middle" font-size="39" font-family="system-ui,sans-serif" font-weight="700">${zoom}×</text>
    ${n?dots.join(''):''}</g>`
}

export function scopeMarkup(range:Range,zoom:number){
  const {max}=range,{glass,rim,accent,mark}=frames[max]
  const variable=range.min<max
  const count=variable?52:28
  const ticks=Array.from({length:count},(_,i)=>
    `<path d="M0 ${-rim+4}v${i%4?9:15}" transform="rotate(${i*360/count})"/>`)
  const tabs=(max===2?[55,125,235,305]:max===3?[0,90,180,270]:max===4?[45,135,225,315]:max===6?[-68,68,180]:[-90,0,90,180])
    .map(a=>`<g transform="rotate(${a}) translate(0 ${-rim})">
      <path d="M-99 25l9-51 22-17H68l22 17 9 51Z" fill="url(#rimSteel)" stroke="#101419" stroke-width="7"/>
      <path d="M-67-29H67l8 24H-75Z" fill="#141a20"/>
      <path d="M-54-27l-5 19 M-36-27l-3 19 M-19-27l-1 19 M0-27V-8 M19-27l1 19 M36-27l3 19 M54-27l5 19" stroke="#45515b" stroke-width="6"/>
    </g>`)
  const axes=max<4?'':`<path d="M-${glass} 0H-36 M36 0H${glass} M0 36V${glass}${variable?' M0 -'+glass+'V-36':''}"
    fill="none" stroke="#11191c" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
    <path d="M-${glass} 0H-143 M143 0H${glass} M0 143V${glass}" stroke="#10191ee0" stroke-width="6"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" color="${accent}" aria-hidden="true">
    <defs>
      <linearGradient id="rimSteel" x2=".24" y2="1"><stop stop-color="#75828d"/><stop offset=".1" stop-color="#39434b"/><stop offset=".57" stop-color="#1e2328"/><stop offset=".92" stop-color="#080b0d"/><stop offset="1" stop-color="#252c32"/></linearGradient>
      <radialGradient id="lensTint"><stop offset=".72" stop-color="#244f66" stop-opacity="0"/><stop offset=".96" stop-color="#0c3442" stop-opacity=".16"/><stop offset="1" stop-color="#041115" stop-opacity=".62"/></radialGradient>
    </defs>
    <g fill="none">
      <circle r="${(rim+glass)/2}" stroke="url(#rimSteel)" stroke-width="${rim-glass}"/>
      <circle r="${rim-5}" stroke="#0c1116" stroke-width="11"/>
      <g stroke="#81909a" stroke-opacity=".32" stroke-width="3">${ticks.join('')}</g>
      ${tabs.join('')}
      <circle r="${rim-20}" stroke="#0d1215" stroke-width="7"/>
      <circle r="${rim-27}" stroke="#98a7b0" stroke-width="2" opacity=".22"/>
      <circle r="414" stroke="#242b30" stroke-width="12"/>
      <circle r="${glass+9}" stroke="#040608" stroke-width="20"/>
      <circle r="${glass+18}" stroke="#718289" stroke-width="2" opacity=".53"/>
      <circle r="${glass}" fill="url(#lensTint)"/>
      <circle r="${glass-4}" stroke="#afebef" opacity=".38" stroke-width="3" stroke-dasharray="177 47 31 3000" transform="rotate(-144)"/>
      <path d="M-21 ${-rim+18}h42" stroke="currentColor" stroke-width="6"/>
      ${axes}
      <path d="${mark}" stroke="#0d1215" stroke-opacity=".76" stroke-width="4" vector-effect="non-scaling-stroke"/>
      <path d="${mark}" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>
    </g>
    ${dial(range,zoom)}
  </svg>`
}

export function showScope(reticle:HTMLElement,w:Weapon|null|undefined,zoom:number){
  const range=!reticle.hidden&&reticle.classList.contains('scope')?zoomRange(w):undefined
  let overlay=document.getElementById('scopeOverlay')
  if(!range){
    if(overlay&&!overlay.hidden)overlay.hidden=true
    return
  }
  if(!overlay){
    overlay=document.createElement('div')
    overlay.id='scopeOverlay'
    reticle.parentElement!.prepend(overlay)
  }
  if(overlay.hidden)overlay.hidden=false
  if(overlay.dataset.lens===String(range.max)&&overlay.dataset.zoom===String(zoom))return
  overlay.dataset.lens=String(range.max)
  overlay.dataset.zoom=String(zoom)
  overlay.innerHTML=scopeMarkup(range,zoom)
}
