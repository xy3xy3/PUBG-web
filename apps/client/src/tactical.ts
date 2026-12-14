import {MAX_WAYPOINTS,canTravelTraining,aircraftAt,closestPass,mapId,mapNames,world,type State,type Player,type Point} from '@rift/game'
import {el,esc,icon,modal,tool,toast} from './ui.js'
import {t} from './i18n.js'
import {MapCamera} from './mapCamera.js'
import {mapRouteModifier,short} from './controls.js'
import {controls} from './settings.js'
import {routeLength,teamColor,type Signal} from './mapSignals.js'
import {mapGesture} from './mapGesture.js'
import {trainingStations} from './trainingMap.js'
import {mountTours,updateToursMenu} from './trainingTours.js'
import './tacticalMap.css'

let camera:MapCamera
export function mapView(){return camera}
export function openTactical(s:State,p:Player){
  const id=mapId(s.config)
  camera=new MapCamera(world(id).radius)
  const touch=!!document.getElementById('stick')
  const modifier=controls.prefs.bind.mapModifier.keys.filter(Boolean).map(short).join(' / ')
  const hint=touch?t('Tap to place · Pinch to zoom'):modifier?t('Right-click to pin · {0} + right-click adds a stop',modifier):t('Right-click to pin')
  modal(mapNames[id],`<div class="tactical"><canvas id="fullmap" width="960" height="960" tabindex="0" aria-label="${t('Tactical map')}"></canvas>
    <aside><div class="mapTools">${tool('mapOut','Minus','Zoom out')}<output id="mapScale"></output>${tool('mapIn','Plus','Zoom in')}${tool('mapReset','RotateCcw','Reset map')}</div>
    ${p.alive?`<div class="mapActions">
      <button data-do="mapRoute" aria-pressed="false">${icon('Navigation',16)}${t('Route')} <output id="routeCount"></output></button>
      <button data-do="mapClear">${icon('X',16)}${t('Clear marks')}</button>
      </div><p class="mapHint">${hint}</p>`:''}
    ${s.config.mode==='training'&&p.alive?trainingStations():''}
    <div id="mapReadout"></div></aside></div>`,true)
  const canvas=el<HTMLCanvasElement>('fullmap')
  const layout=canvas.parentElement!
  const button=layout.querySelector<HTMLButtonElement>('[data-do=mapRoute]')
  const enabled=()=>!!button&&(controls.player()?.alive??p.alive)
  const routing=()=>button?.getAttribute('aria-pressed')==='true'
  const clear=()=>{
    if(!enabled())return
    controls.tactical={op:'clear'}
    button?.setAttribute('aria-pressed','false')
  }
  mapGesture(canvas,camera,routing,(point,append)=>{
    if(!enabled())return
    controls.tactical={op:append?'waypoint':'marker',...point}
    if(!append)button?.setAttribute('aria-pressed','false')
  },event=>mapRouteModifier(controls.prefs,event))
  layout.onclick=e=>{
    const target=(e.target as Element).closest('button')
    const action=target?.dataset.do
    if(!action)return
    e.stopPropagation()
    if(action==='travel'&&s.config.mode==='training'&&target?.dataset.course&&canTravelTraining(controls.player()??p)){
      controls.commands.push({op:'practice',id:target.dataset.course})
      controls.ui('map')
      if(target.dataset.course==='station:duel-hall')toast('To invite a friend, open Lobby → Rooms → Private 1v1.')
      return
    }
    if(action==='mapIn')camera.zoom(1.5)
    if(action==='mapOut')camera.zoom(1/1.5)
    if(action==='mapReset')camera.zoom(1/camera.factor)
    if(action==='mapClear')clear()
    if(action==='mapRoute')button?.setAttribute('aria-pressed',String(!routing()))
  }
  layout.closest<HTMLElement>('[role=dialog]')!.onkeydown=e=>{
    const action=(['mapClear','mapZoomIn','mapZoomOut','mapReset'] as const)
      .find(k=>controls.prefs.bind[k].keys.includes(e.code))
    if(!action)return
    e.preventDefault()
    e.stopPropagation()
    if(e.repeat)return
    if(action==='mapClear')clear()
    if(action==='mapZoomIn')camera.zoom(1.5)
    if(action==='mapZoomOut')camera.zoom(1/1.5)
    if(action==='mapReset')camera.zoom(1/camera.factor)
  }
  if(id==='training'&&p.alive)mountTours(s,p)
  canvas.focus({preventScroll:true})
}
export function approach(s:State,point:Point){
  const remaining=closestPass(s.flight,point)-Math.max(0,s.time)
  return remaining<-.7?t('Passed'):remaining<.7?t('Closest pass'):t('Pass in {0}s',Math.ceil(remaining))
}
export function markerReadout(s:State,p:Player,signals:Signal[]){
  const scale=el('mapScale'),panel=el('mapReadout')
  if(!scale||!panel)return
  scale.textContent=camera.factor.toFixed(1)+'x'
  if(s.config.mode==='training'){
    const stations=el<HTMLFieldSetElement>('trainingStations')
    updateToursMenu(s,p)
    const unavailable=!canTravelTraining(p)
    if(stations&&stations.disabled!==unavailable)stations.disabled=unavailable
  }
  const count=el('routeCount')
  if(count){
    const n=s.tactics?.[p.id]?.path.length??0
    count.textContent=n+'/'+MAX_WAYPOINTS
    count.classList.toggle('full',n>=MAX_WAYPOINTS)
  }
  const rows=signals.map(({point,kind,owner,color,label,seconds})=>{
    const d=Math.round(Math.hypot(point.x-p.x,point.z-p.z))
    const subtitle=kind==='marker'&&p.motion==='plane'?approach(s,point):seconds!==undefined?seconds+' s':''
    return `<div class="mapPin" data-kind="${kind}" style="color:${color}">
      ${icon(kind==='loot'?'Package':kind==='enemy'?'TriangleAlert':'MapPin',16)}<bdi>${esc(owner.name)}</bdi><span>${d} m</span>
      <small>${esc(label)}${subtitle?' · '+subtitle:''}</small></div>`
  }).join('')
  const paths=s.players.filter(q=>q.team===p.team).map(owner=>{
    const path=s.tactics?.[owner.id]?.path
    if(!path?.length)return ''
    return `<div class="mapPin" data-kind="route" style="color:${teamColor(s,p,owner)}">
      ${icon('Navigation',16)}<bdi>${esc(owner.name)}</bdi><span>${routeLength(path)} m</span>
      <small>${t('Route')} · ${path.length}/${MAX_WAYPOINTS}</small></div>`
  }).join('')
  const items=(p.motion==='plane'?`<div class="flightTime">${icon('Plane',18)} ${t('Exit in {0}s',Math.ceil(s.flight.duration-Math.max(0,s.time)))}</div>`:'')+paths+rows
  if(panel.dataset.text!==items){panel.innerHTML=items;panel.dataset.text=items}
}
export function drawRoute(ctx:CanvasRenderingContext2D,s:State,p:Player,zoom:number,full:boolean){
  const {start,end,yaw}=s.flight
  ctx.save()
  ctx.strokeStyle='#fffc'
  ctx.lineWidth=2.5/zoom
  ctx.beginPath()
  ctx.moveTo(start.x,start.z)
  ctx.lineTo(end.x,end.z)
  ctx.setLineDash([9/zoom,6/zoom])
  ctx.stroke()
  ctx.setLineDash([])
  if(s.markers[p.id]){
    const point=s.markers[p.id]
    const pass=aircraftAt(s.flight,closestPass(s.flight,point))
    ctx.strokeStyle='#ffd151'
    ctx.beginPath()
    ctx.moveTo(pass.x,pass.z)
    ctx.lineTo(point.x,point.z)
    ctx.stroke()
  }
  ctx.translate(s.plane.x,s.plane.z)
  ctx.rotate(yaw)
  const size=(full?1.5:1)/zoom
  ctx.scale(size,size)
  ctx.beginPath()
  ctx.moveTo(0,-16)
  for(const [x,z] of [[3,-12],[3,-4],[17,3],[17,6],[3,3],[2,10],[7,14],[7,16],[0,14],[-7,16],[-7,14],[-2,10],[-3,3],[-17,6],[-17,3],[-3,-4],[-3,-12]])ctx.lineTo(x,z)
  ctx.closePath()
  ctx.fillStyle='#ffcf4d'
  ctx.strokeStyle='#172632'
  ctx.lineWidth=2
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
