import {landingHeight,type Player,type State} from '@rift/game'
import {language,t} from './i18n.js'

// Scale limits affect the needles, never the numeric readouts. The island
// route starts at 180 m; the steepest dive approaches 230 km/h.
const heightScale=200,speedScale=240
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

function gauge(id:string,label:string,unit:string,max:number,detail=''){
  return `<div class="flightGauge ${id}">
    <div><span>${t(label)}</span><strong></strong> <small>${unit}</small>${detail}</div>
    <div class="flightScale" aria-hidden="true"><b>${max}</b><i></i><b>0</b></div>
  </div>`
}

// Leave the gauge nodes in place between frames, including during inflation.
// Keep numeric readings in normal reading order, not a rapid-fire live region.
export function showFlightHud(panel:HTMLElement,reading:ReturnType<typeof flightReadout>){
  if(panel.hidden!==!reading)panel.hidden=!reading
  if(!reading)return
  if(panel.lang!==language){
    panel.lang=language
    const sea=`<div class="flightSea">${t('Altitude')} <b></b> m</div>`
    panel.innerHTML=gauge('clearance','Above ground','m',heightScale,sea)+
      gauge('descent','Descent','km/h',speedScale)+
      `<div class="drift">${t('Horizontal speed')} <b></b> km/h</div>`
  }
  const set=(selector:string,text:string)=>{
    const node=panel.querySelector<HTMLElement>(selector)!
    if(node.textContent!==text)node.textContent=text
  }
  set('.clearance strong',reading.height)
  set('.flightSea b',reading.altitude)
  set('.descent strong',String(reading.descent))
  set('.drift b',String(reading.horizontal))
  panel.style.setProperty('--height-level',Math.min(1,Number(reading.height)/heightScale)*100+'%')
  panel.style.setProperty('--speed-level',Math.min(1,reading.descent/speedScale)*100+'%')
}
