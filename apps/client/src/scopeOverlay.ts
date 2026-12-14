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
  const depth=rim-glass
  // Build the falloff over the width of the frame, not the viewport. The
  // same material then fits even the thinnest face without shrinking the view.
  const at=(t:number)=>((glass+depth*t)/rim).toFixed(4)
  const tabs=(max===2?[55,125,235,305]:max===3?[0,90,180,270]:max===4?[45,135,225,315]:max===6?[-68,68,180]:[-90,0,90,180])
    .map(a=>{
      const light=.5+.5*Math.cos((a+34)*Math.PI/180)
      return `<g transform="rotate(${a}) translate(0 ${-rim})">
        <path d="M-99 25l9-51 22-17H68l22 17 9 51Z" fill="#101315" stroke="#0a0d0f" stroke-width="7"/>
        <path d="M-95 17l8-41 21-16H66l21 16 8 41Z" fill="url(#rimSteel)" opacity="${(.32+.68*light).toFixed(2)}"/>
        <path d="M-87-24l21-16H66l21 16" stroke="#dedbc9" stroke-width="2" opacity="${(.07+.38*light).toFixed(2)}"/>
      </g>`
    })
  const axes=max<4?'':`<path d="M-${glass} 0H-36 M36 0H${glass} M0 36V${glass}${variable?' M0 -'+glass+'V-36':''}"
    fill="none" stroke="#11191c" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
    <path d="M-${glass} 0H-143 M143 0H${glass} M0 143V${glass}" stroke="#10191ee0" stroke-width="6"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" color="${accent}" aria-hidden="true">
    <defs>
      <linearGradient id="rimSteel" x1=".22" y1=".085" x2=".78" y2=".915">
        <stop stop-color="#908e82"/><stop offset=".048" stop-color="#545855"/>
        <stop offset=".22" stop-color="#33393b"/><stop offset=".46" stop-color="#24292b"/>
        <stop offset=".75" stop-color="#1d2224"/><stop offset=".92" stop-color="#131519"/>
        <stop offset="1" stop-color="#323c41"/>
      </linearGradient>
      <radialGradient id="rimDepth" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${rim}">
        <stop offset="${at(0)}" stop-color="#030607"/>
        <stop offset="${at(.1)}" stop-color="#080b0e" stop-opacity=".86"/>
        <stop offset="${at(.32)}" stop-color="#10151a" stop-opacity=".08"/>
        <stop offset="${at(.61)}" stop-color="#05080a" stop-opacity=".36"/>
        <stop offset="${at(.65)}" stop-color="#919994" stop-opacity=".11"/>
        <stop offset="${at(.87)}" stop-color="#0e1113" stop-opacity=".25"/>
        <stop offset="${at(.97)}" stop-color="#080a0c" stop-opacity=".76"/>
        <stop offset="1" stop-color="#090c0f"/>
      </radialGradient>
      <radialGradient id="lensTint">
        <stop offset=".72" stop-color="#223e47" stop-opacity="0"/>
        <stop offset=".89" stop-color="#234653" stop-opacity=".065"/>
        <stop offset=".965" stop-color="#0c252d" stop-opacity=".19"/>
        <stop offset="1" stop-color="#060e14" stop-opacity=".64"/>
      </radialGradient>
      <linearGradient id="glassSheen" x1=".22" y1=".085" x2=".78" y2=".915">
        <stop stop-color="#a2dce4" stop-opacity=".46"/>
        <stop offset=".15" stop-color="#668bba" stop-opacity="0"/>
        <stop offset=".86" stop-color="#bf8d5d" stop-opacity="0"/>
        <stop offset="1" stop-color="#efd2a1" stop-opacity=".28"/>
      </linearGradient>
    </defs>
    <g fill="none">
      <circle r="${(rim+glass)/2}" stroke="url(#rimSteel)" stroke-width="${depth}"/>
      <circle r="${(rim+glass)/2}" stroke="url(#rimDepth)" stroke-width="${depth}"/>
      <circle r="${rim-4}" stroke="url(#rimSteel)" stroke-width="3"/>
      ${tabs.join('')}
      <circle r="${glass+depth*.13}" stroke="url(#rimSteel)" stroke-width="3" transform="rotate(180)"/>
      <circle r="${glass}" fill="url(#lensTint)"/>
      <circle r="${glass-4}" stroke="url(#glassSheen)" stroke-width="7"/>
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
