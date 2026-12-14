import {landingHeight,type Player,type State} from '@rift/game'
import {language,t} from './i18n.js'

// The island flight starts at 180 m. Show a fixed 0–200 m column on the
// left and a moving ±100 km/h tape on the right, even during a 230 km/h dive.
const heightScale=200,speedSpan=200
const metres=(n:number)=>n<10?n.toFixed(1):String(Math.round(n))

export function flightReadout(s:State,p:Player){
  if(!p.alive||(p.motion!=='fall'&&p.motion!=='chute'&&!(p.motion==='air'&&p.chuteReleased)))return null
  const height=Math.max(0,p.y-landingHeight(s,p.x,p.z,p.y))
  return {
    height:metres(height),
    altitude:metres(Math.max(0,p.y)),
    descent:Math.round(Math.max(0,-p.vy)*3.6),
    horizontal:Math.round(Math.hypot(p.vx,p.vz)*3.6)
  }
}

function graduations(span:number,max:number){
  let ticks=''
  for(let value=0;value<=max;value+=10){
    ticks+=`<i style="bottom:${100*value/span}%">${value%50===0?value:''}</i>`
  }
  return `<div class="flightScale" aria-hidden="true"><div>${ticks}</div></div>`
}

function gauge(label:string,unit:string,detail:string,ticks:string,altitude=false){
  return `<div class="flightGauge ${altitude?'flightSea':'descent'}">
    <span class="flightCaption">${t(label)}</span> <span class="flightValue"><strong></strong> ${unit}</span>
    <div class="flightDetail">${t(detail)} <b></b> ${unit}</div>
    ${ticks}
  </div>`
}

// Leave the gauge nodes in place between frames, including during inflation.
// Keep numeric readings in normal reading order, not a rapid-fire live region.
export function showFlightHud(panel:HTMLElement,reading:ReturnType<typeof flightReadout>){
  if(panel.hidden!==!reading)panel.hidden=!reading
  if(!reading)return
  if(panel.lang!==language){
    panel.lang=language
    panel.innerHTML=gauge('Altitude','m','Above ground',graduations(heightScale,heightScale),true)+
      gauge('Descent','km/h','Horizontal speed',graduations(speedSpan,350))
  }
  const set=(selector:string,text:string)=>{
    const node=panel.querySelector<HTMLElement>(selector)!
    if(node.textContent!==text)node.textContent=text
  }
  set('.flightSea strong',reading.altitude)
  set('.flightSea b',reading.height)
  set('.descent strong',String(reading.descent))
  set('.descent b',String(reading.horizontal))
  const altitude=Number(reading.altitude)
  panel.style.setProperty('--height-level',Math.min(1,altitude/heightScale)*100+'%')
  panel.style.setProperty('--surface-level',Math.max(0,altitude-Number(reading.height))/heightScale*100+'%')
  panel.style.setProperty('--speed-offset',reading.descent/speedSpan*100+'%')
}
