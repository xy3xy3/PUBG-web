import {aircraftAt,closestPass,mapId,mapNames,world,type State,type Player,type Point} from '@rift/game'
import {el,esc,icon,modal,tool} from './ui.js'
import {t} from './i18n.js'
import {MapCamera} from './mapCamera.js'
import {controls} from './settings.js'

let camera:MapCamera
export function mapView(){return camera}
export function openTactical(s:State,p:Player){
  const id=mapId(s.config)
  camera=new MapCamera(world(id).radius)
  modal(mapNames[id],`<div class="tactical"><canvas id="fullmap" width="960" height="960" aria-label="${t('Tactical map')}"></canvas>
    <aside><div class="mapTools">${tool('mapOut','Minus','Zoom out')}<output id="mapScale"></output>${tool('mapIn','Plus','Zoom in')}${tool('mapReset','RotateCcw','Reset map')}
    ${p.alive?tool('mapClear','X','Remove waypoint'):''}</div>
    <div id="mapReadout"></div></aside></div>`,true)
  const canvas=el<HTMLCanvasElement>('fullmap')
  let drag:{id:number;x:number;y:number;startX:number;startY:number;moved:boolean}|null=null
  const at=(x:number,y:number)=>{
    const rect=canvas.getBoundingClientRect()
    return {u:(x-rect.left)/rect.width,v:(y-rect.top)/rect.height}
  }
  canvas.onpointerdown=e=>{
    if(drag)return
    if(e.button===2){if(p.alive)controls.waypoint=null;return}
    if(e.button!==0)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5)return
    drag.moved=true
    camera.pan((e.clientX-drag.x)/canvas.clientWidth,(e.clientY-drag.y)/canvas.clientHeight)
    drag.x=e.clientX
    drag.y=e.clientY
  }
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(p.alive&&!drag.moved){
      const {u,v}=at(e.clientX,e.clientY)
      controls.waypoint=camera.position(u,v)
    }
    drag=null
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.onwheel=e=>{
    e.preventDefault()
    e.stopPropagation()
    const {u,v}=at(e.clientX,e.clientY)
    camera.zoom(e.deltaY<0?1.35:1/1.35,u,v)
  }
  canvas.parentElement!.onclick=e=>{
    const action=(e.target as Element).closest('button')?.dataset.do
    if(action==='mapIn')camera.zoom(1.5)
    if(action==='mapOut')camera.zoom(1/1.5)
    if(action==='mapReset')camera=new MapCamera(world(id).radius)
    if(action==='mapClear'&&p.alive)controls.waypoint=null
  }
}
export function approach(s:State,point:Point){
  const remaining=closestPass(s.flight,point)-Math.max(0,s.time)
  return remaining<-.7?t('Passed'):remaining<.7?t('Closest pass'):t('Pass in {0}s',Math.ceil(remaining))
}
export function markerReadout(s:State,p:Player){
  const scale=el('mapScale'),panel=el('mapReadout')
  if(!scale||!panel)return
  scale.textContent=camera.factor.toFixed(1)+'x'
  const rows=s.players.filter(a=>a.team===p.team&&s.markers[a.id]).map(a=>{
    const point=s.markers[a.id]
    const d=Math.round(Math.hypot(point.x-p.x,point.z-p.z))
    return `<div class="mapPin ${p===a?'own':''}">${icon('MapPin',16)}<b>${esc(a.name)}</b><span>${d} m</span>
      ${p.motion==='plane'?'<small>'+approach(s,point)+'</small>':''}</div>`
  }).join('')
  const items=(p.motion==='plane'?`<div class="flightTime">${icon('Plane',18)} ${t('Exit in {0}s',Math.ceil(s.flight.duration-Math.max(0,s.time)))}</div>`:'')+rows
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
export function drawMarkers(ctx:CanvasRenderingContext2D,s:State,p:Player,zoom:number,full:boolean){
  for(const owner of s.players){
    const pin=s.markers[owner.id]
    if(!pin||p.team!==owner.team)continue
    ctx.save()
    ctx.translate(pin.x,pin.z)
    const factor=(full?1.5:1)/zoom
    ctx.scale(factor,factor)
    ctx.fillStyle=p===owner?'#ffd047':'#67edff'
    ctx.strokeStyle='#0c1b21'
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(-9,-13)
    ctx.arc(0,-17,10,Math.PI*.88,Math.PI*2.12)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.fillStyle='#11292b'
    ctx.beginPath()
    ctx.arc(0,-17,4,0,Math.PI*2)
    ctx.fill()
    ctx.restore()
  }
}
