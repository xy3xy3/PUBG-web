import {canTravelTraining,circuitGates,lagoonGates,ground,trialCar,vehicleSpec,world,type Player,type State,type Vec} from '@rift/game'
import {controls} from './settings.js'
import {el,icon} from './ui.js'
import {t} from './i18n.js'
import './trainingTours.css'

type Run=NonNullable<Player['trainingTour']>
const skydive=(offset:number)=>offset?'drop-course:'+offset:'drop-course'
const seconds=(time:number)=>Math.max(0,time).toFixed(2)+' s'
const meters=(distance:number)=>distance.toFixed(1)+' m'
const landing=()=>world('training').places.find(q=>q.name==='Drop Zone')!
const track=(r:Extract<Run,{kind:'drive'}>)=>r.water?lagoonGates:circuitGates
const gate=(r:Extract<Run,{kind:'drive'}>)=>track(r)[r.start===undefined?0:r.splits.length+1]
const retryFree=()=>!Object.values(controls.prefs.bind).some(setting=>setting.keys.includes('Enter'))
function launch(offset:number){
  controls.commands.push({op:'practice',id:skydive(offset)})
  if(offset){controls.yaw=0;controls.pitch=-.26}
}

export function retryLanding(s:State,p:Player){
  const r=p.trainingTour
  if(s.config.mode!=='training'||r?.kind!=='drop'||r.at===undefined||!canTravelTraining(p)||!retryFree())return false
  launch(r.offset)
  return true
}

// These controls remain reachable for drivers while ordinary station travel
// is disabled. Re-check the live player on click; the simulation revalidates.
export function mountTours(s:State,p:Player){
  const menu=el('trainingStations')
  if(!menu)return
  const panel=document.createElement('details')
  panel.id='tourPanel'
  panel.open=!!p.car||!!p.trainingTour
  panel.innerHTML='<summary>'+t('Driving & landing trials')+'</summary>'+
    '<button type="button" data-tour="road">'+icon('CarFront',17)+'<span></span></button>'+
    '<button type="button" data-tour="water">'+icon('Navigation',17)+'<span></span></button>'+
    '<div>'+[0,24,42].map(n=>'<button type="button" data-tour="'+n+'">'+n+' m</button>').join('')+'</div>'+
    '<small>'+t('Jump approach · distance to the ring')+'</small>'
  panel.onclick=e=>{
    const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-tour]')
    if(!b||b.disabled)return
    const player=controls.player()??p
    if(b.dataset.tour==='road'||b.dataset.tour==='water'){
      const water=b.dataset.tour==='water'
      controls.commands.push({op:'practice',id:water?'lagoon-start':'circuit-start'})
      controls.yaw=water?Math.PI/2:0
      controls.pitch=-.1
    }else{
      if(!canTravelTraining(player))return
      launch(Number(b.dataset.tour))
    }
    controls.ui('map')
  }
  panel.ontoggle=()=>updateToursMenu(s,controls.player()??p)
  menu.before(panel)
  updateToursMenu(s,p)
}
export function updateToursMenu(s:State,p:Player){
  const panel=el('tourPanel')
  if(!panel||!panel.hasAttribute('open'))return
  const car=trialCar(s,p)
  const road=panel.querySelector<HTMLButtonElement>('[data-tour=road]')!
  const label=road.querySelector('span')!
  const desc=car?t(p.car?'Reset to grid':'Circuit to pier')+' · '+t(vehicleSpec(car).name):
    t(p.car?'Stop alone in the driver seat':'No free garage car')
  if(label.textContent!==desc)label.textContent=desc
  road.disabled=!car
  const boat=trialCar(s,p,true),water=panel.querySelector<HTMLButtonElement>('[data-tour=water]')!
  const hint=boat?t(p.car?'Reset to dock':'Boat circuit'):t('Launch unavailable')
  const waterLabel=water.querySelector('span')!
  if(waterLabel.textContent!==hint)waterLabel.textContent=hint
  water.disabled=!boat
  water.hidden=!!p.car&&s.cars.find(c=>c.id===p.car)?.kind!=='boat'
  road.hidden=!!p.car&&!water.hidden
  const blocked=!canTravelTraining(p)
  for(const b of panel.querySelectorAll<HTMLButtonElement>('div button'))b.disabled=blocked
}

export function drawTour(ctx:CanvasRenderingContext2D,p:Player,px:number){
  const r=p.trainingTour
  if(!r||r.at!==undefined)return
  ctx.save()
  ctx.lineWidth=2*px
  ctx.strokeStyle='#ffd36e'
  if(r.kind==='drive'){
    ctx.beginPath()
    if(r.water){
      ctx.moveTo(17,59)
      ctx.arc(20,68,9,-Math.PI/2,Math.PI/2)
      ctx.arc(-20,68,9,Math.PI/2,1.5*Math.PI)
      ctx.lineTo(6,59)
    }else{
      ctx.moveTo(-96,22)
      ctx.arc(-74,-74,22,Math.PI,1.5*Math.PI)
      ctx.arc(74,-74,22,-Math.PI/2,0)
      ctx.arc(80,15,16,0,Math.PI/2)
      ctx.arc(18,40,9,-Math.PI/2,-Math.PI,true)
      ctx.lineTo(9,45)
    }
    ctx.setLineDash([5*px,4*px])
    ctx.stroke()
    ctx.setLineDash([])
    const g=gate(r),half=r.water?4:6
    ctx.beginPath()
    ctx.moveTo(g.x-half*g.dz,g.z+half*g.dx)
    ctx.lineTo(g.x+half*g.dz,g.z-half*g.dx)
    ctx.lineWidth=4*px
    ctx.stroke()
  }
  const q=r.kind==='drive'?gate(r):landing()
  ctx.beginPath()
  ctx.arc(q.x,q.z,r.kind==='drive'?4*px:11,0,Math.PI*2)
  ctx.strokeStyle='#75f7e4'
  ctx.lineWidth=2*px
  ctx.stroke()
  ctx.restore()
}
export function tourHud(s:State,p:Player,project:(v:Vec)=>{x:number;z:number}|null,yaw:number){
  const r=p.trainingTour
  let hud=el('tourHud')
  if(!r){
    if(hud)hud.remove()
    return
  }
  if(!hud){
    hud=document.createElement('div');hud.id='tourHud'
    hud.innerHTML='<div><strong></strong><span></span><button type="button">'+t('Jump again')+'</button></div><i></i>'
    el('hud').append(hud)
    hud.querySelector('button')!.onclick=()=>{
      const player=controls.player()
      if(player?.trainingTour?.kind==='drop'&&canTravelTraining(player))launch(player.trainingTour.offset)
    }
  }
  const line=hud.querySelector('strong')!,detail=hud.querySelector('span')!,pin=hud.querySelector('i')!
  const retry=hud.querySelector('button')!
  retry.hidden=true;pin.hidden=true
  let text='',sub=''
  if(r.kind==='drive'){
    const previous=r.splits.at(-1)??0
    if(r.at!==undefined){
      text=t('Pier finish')+' · '+seconds(previous)
      sub=r.splits.map((v,i)=>'S'+(i+1)+' '+(v-(r.splits[i-1]??0)).toFixed(2)).join('  ')
    }else{
      text=r.start===undefined?t(r.water?'Pass the first gate to start':'Cross the line to start'):seconds(s.time-r.start)+' · '+(r.splits.length+1)+'/'+(track(r).length-1)
      if(r.splits.length)text+=' · S'+r.splits.length+' '+seconds(previous-(r.splits.at(-2)??0))
    }
  }else if(r.error!==undefined){
    text=t('Landing error')+' · '+meters(r.error)
    const touch=!!el('stick')
    retry.hidden=!touch||!canTravelTraining(p)
    sub=t(r.error<=3.5?'Inner ring':r.error<=7.3?'Middle ring':r.error<=12.8?'Outer ring':'Outside ring')
    if(!touch&&retryFree()&&canTravelTraining(p))sub+=' · Enter '+t('Jump again')
  }else text=t('Drop Zone')+' · '+r.offset+' m'
  if(r.at===undefined){
    const q=r.kind==='drive'?gate(r):landing()
    const angle=Math.atan2(q.x-p.x,p.z-q.z)-yaw
    const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/Math.PI)%8+8)%8]
    sub=arrow+' '+(r.kind==='drive'?t(gate(r).label):t('Landing error'))+' · '+meters(Math.hypot(q.x-p.x,q.z-p.z))
    const projected=project({...q,y:ground('training',q.x,q.z)+1.2})
    if(projected&&projected.x>.06&&projected.x<.94&&projected.z>.22&&projected.z<.83){
      pin.hidden=false;pin.style.left=projected.x*100+'%';pin.style.top=projected.z*100+'%'
    }
  }
  if(line.textContent!==text)line.textContent=text
  if(detail.textContent!==sub)detail.textContent=sub
}
