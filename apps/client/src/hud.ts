import {mapRaster} from './mapRaster.js'
import {landmarkLabels} from './landmarkLabels.js'
import {updateMovementCourse} from './movementCourseHud.js'
import {allyColors,drawSignals,teamSignals} from './mapSignals.js'
import {boostPerks,canSprintFire,sprintCarry,medicineOutcome} from '@rift/game'
import {isBrMap,mapId,ground,roadHeight,terrainRoadHeight,roadDistance,landingHeight,world,promptFor,handling,items,guns,zonePlan,zoneMultiplier,type MapId,type State,type Player,type Vec} from '@rift/game'
import {PersonalNotices} from './combatNotice.js'
import {icon,el,esc,modes} from './ui.js'
import {t,promptLabel} from './i18n.js'
import {controls} from './settings.js'
import {flightLookAvailable} from './aerialCamera.js'
import {flightReadout,showFlightHud} from './flightHud.js'
import {FrameRate} from './diagnostics.js'
import {repairHint} from './repairHud.js'
import {initMedicineTimer,updateInventoryMedicine} from './inventoryMedicine.js'
import {reviverFor,MAX_AIR,SUBMERGED_Y,hasSidearm,surfaceSidearm} from '@rift/game'
import {short,wheelItems} from './controls.js'
import {arenaRanks,isDuel,pointsToWin,SCORE_LIMIT,hasRoadEngine,vehicleSpec,rearSeatAllowed} from '@rift/game'
import {vehicleMeters} from './vehicleMeters.js'
import {itemArt} from './itemArt.js'
import {showScope} from './scopeOverlay.js'
import {approach,drawRoute,mapView,markerReadout} from './tactical.js'
import {drawTraining} from './trainingMap.js'
import {drawMiniDistricts} from './miniDistricts.js'
import {drawTour,tourHud} from './trainingTours.js'
import {ZoneNotice} from './zoneNotice.js'
import {keysWithFallback} from './controls.js'
import {focusHud,idleLungs,oxygenHud} from './focusHud.js'
import {activeHud,bloomDial,reserveLabel,slotHud,touchSlots,wornHud} from './fieldHud.js'

const atlases=new Map<MapId,HTMLCanvasElement>()
function atlas(mode:MapId){
  if(atlases.has(mode))return atlases.get(mode)!
  const c=document.createElement('canvas'),ctx=c.getContext('2d')!
  const {radius:r,boxes}=world(mode)
  const {size,pixelsPerMetre:f,roadRadius}=mapRaster(mode,r)
  c.width=c.height=size
  // Rasterize once, with the same world-to-pixel transform as the overlays.
  const pixels=ctx.createImageData(c.width,c.height),lagoon=mode==='sanhok'
  const row=new Float32Array(c.width)
  for(let j=0;j<c.height;j++){
    let left=0
    for(let k=0;k<c.width;k++){
      const x=k/f-r,z=j/f-r,y=ground(mode,x,z)
      const road=roadDistance(mode,x,z)<roadRadius
      const shade=(j?(y-row[k]):0)+(k?(y-left):0)
      row[k]=left=y
      const contour=Math.round(y)%6===0?-8:0
      const hill=y*1.55+contour+Math.max(-32,Math.min(32,shade*23*f))
      const i=(j*c.width+k)*4
      if(lagoon){
        // Pale tidal flats, deep teal channels and green contours. The raster
        // and the flight path stay in the same world-space coordinate system.
        const shore=Math.max(0,1-Math.abs(y)/1.85)
        pixels.data[i]=y<0?20+39*shore:road?239:50+hill+108*shore
        pixels.data[i+1]=y<0?118+28*shore+5*y:road?199:90+hill+63*shore
        pixels.data[i+2]=y<0?132+24*shore+4*y:road?120:56+hill*.7+41*shore
        const chalk=Math.max(0,Math.min(1,(62-Math.hypot(x-224,(z-44)*1.14))/19))
        if(y>=0&&!road&&chalk>0){
          pixels.data[i]=pixels.data[i]*(1-chalk)+(176+shade*3)*chalk
          pixels.data[i+1]=pixels.data[i+1]*(1-chalk)+(155+shade*3)*chalk
          pixels.data[i+2]=pixels.data[i+2]*(1-chalk)+(115+shade*3)*chalk
        }
      }else{
        pixels.data[i]=y<0?30+y:road?196:65+hill
        pixels.data[i+1]=y<0?101+y*3:road?184:83+hill
        pixels.data[i+2]=y<0?121+y*2:road?159:67+hill
      }
      pixels.data[i+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
  ctx.setTransform(f,0,0,f,size/2,size/2)
  for(const b of boxes){
    if(b.kind==='pine'){
      ctx.fillStyle='#182c2566'
      ctx.beginPath()
      ctx.arc(b.x,b.z,b.h*(lagoon?.4:.31),0,Math.PI*2)
      ctx.fill()
      continue
    }
    if(b.kind==='pier')continue
    // The freight stair and lower berth form one walkable shore connection.
    const crossing=b.kind==='bridge'||b.kind==='poi-freight-step'||b.kind==='poi-freight-deck'
    ctx.fillStyle=crossing?'#e8d6a8':b.kind==='parapet'||b.kind==='pylon'?'#a96947':b.kind==='rock'?'#5b584e':'#b4aa94'
    ctx.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)
  }
  atlases.set(mode,c)
  return c
}
export function mapDraw(canvas:HTMLCanvasElement,s:State,p:Player,full:boolean,signals=teamSignals(s,p),cssWidth=canvas.clientWidth,sandbox=false){
  const ctx=canvas.getContext('2d')!,m=mapId(s.config),r=world(m).radius
  const half=canvas.width/2
  const zoom=full?half/mapView().halfSpan:p.motion==='plane'?half/r:half/(isBrMap(m)?90:31)
  const px=canvas.width/Math.max(1,cssWidth)/zoom
  const center=full?mapView().center:p.motion==='plane'?{x:0,z:0}:p
  ctx.fillStyle='#132e3b'
  ctx.fillRect(0,0,half*2,half*2)
  ctx.save()
  ctx.translate(half-center.x*zoom,half-center.z*zoom)
  ctx.scale(zoom,zoom)
  ctx.drawImage(atlas(m),-r,-r,2*r,2*r)
  if(!full&&isBrMap(m)&&p.motion!=='plane')drawMiniDistricts(ctx,world(m),center,half/zoom,px)
  if(isBrMap(m)&&!sandbox){
    ctx.beginPath()
    ctx.arc(s.zone.x,s.zone.z,s.zone.radius,0,2*Math.PI)
    ctx.strokeStyle='#69c4ff'
    ctx.lineWidth=2/zoom
    ctx.stroke()
    ctx.rect(-r,-r,2*r,2*r)
    ctx.fillStyle='#2a80f396'
    ctx.fill('evenodd')
    const {next,pending}=zonePlan(s.config.seed,s.time,s.config.brMap)
    if(!pending&&next.radius>0){
      ctx.beginPath()
      ctx.arc(next.x,next.z,next.radius,0,Math.PI*2)
      ctx.strokeStyle='#fff'
      ctx.stroke()
      const dx=p.x-next.x,dz=p.z-next.z,d=Math.hypot(dx,dz)
      if(p.alive&&d>next.radius&&p.motion!=='plane'){
        ctx.beginPath()
        ctx.moveTo(p.x,p.z)
        ctx.lineTo(next.x+dx*next.radius/d,next.z+dz*next.radius/d)
        ctx.setLineDash([6/zoom,6/zoom])
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
    if(s.time<s.flight.duration&&(full||p.motion==='plane'))drawRoute(ctx,s,p,zoom,full)
    ctx.fillStyle='#ff9226'
    for(const l of s.loot)if(l.container?.startsWith('drop'))ctx.fillRect(l.x-2,l.z-2,5,5)
  }
  if(full){
    ctx.strokeStyle='#ffffff26'
    ctx.lineWidth=1/zoom
    for(let k=-3;k<=3;k++){
      const coordinate=k*r/4
      ctx.beginPath()
      ctx.moveTo(coordinate,-r)
      ctx.lineTo(coordinate,r)
      ctx.moveTo(-r,coordinate)
      ctx.lineTo(r,coordinate)
      ctx.stroke()
    }
    const font=12*px
    ctx.font='600 '+font+'px Barlow'
    ctx.textAlign='center'
    ctx.fillStyle='white'
    ctx.strokeStyle='#132328de'
    ctx.lineWidth=3*px
    ctx.lineJoin='round'
    const extent=half/zoom
    if(m==='training')drawTraining(ctx,center,extent,px,p)
    else if(isBrMap(m)){
      const map=world(m)
      for(const {x,z,name} of landmarkLabels([...map.places,...(map.landmarks??[])],center,extent,font,n=>ctx.measureText(t(n)).width)){
        ctx.strokeText(t(name),x,z)
        ctx.fillText(t(name),x,z)
      }
    }else for(const place of world(m).places){
      if(Math.abs(place.x-center.x)>extent||Math.abs(place.z-center.z)>extent)continue
      const width=ctx.measureText(t(place.name)).width*.5+4*px
      const x=center.x+Math.max(width-extent,Math.min(extent-width,place.x-center.x))
      const z=center.z+Math.max(font-extent,Math.min(extent-5*px,place.z-center.z+font*1.23))
      ctx.strokeText(t(place.name),x,z)
      ctx.fillText(t(place.name),x,z)
    }
  }
  if(m==='training'&&p.trainingTour)drawTour(ctx,p,px)
  drawSignals(ctx,s,p,px,full,signals)
  let friend=0
  for(const a of s.players)if(a.team===p.team){
    const self=a.id===p.id
    if(!self)friend++
    if(!a.alive||a.motion==='plane')continue
    const color=self?'#ffd047':allyColors[(friend-1)%allyColors.length]
    ctx.save()
    ctx.translate(a.x,a.z)
    if(full&&!self){
      ctx.save()
      ctx.scale(px,px)
      ctx.font='bold 12px sans-serif'
      ctx.lineWidth=3
      ctx.strokeStyle='#12212b'
      ctx.fillStyle=color
      ctx.textAlign='center'
      ctx.lineJoin='round'
      const label=friend+' · '+a.name
      ctx.strokeText(label,0,-15,106)
      ctx.fillText(label,0,-15,106)
      ctx.restore()
    }
    ctx.rotate(a.yaw+(a.wing?.turn??0))
    const size=(full?9:self?5.5:4.5)*px
    ctx.scale(size,size)
    ctx.fillStyle=color
    ctx.strokeStyle='#091822'
    ctx.lineWidth=.2
    ctx.beginPath()
    ctx.moveTo(0,-1.2)
    ctx.lineTo(.84,1)
    ctx.lineTo(0,.45)
    ctx.lineTo(-.84,1)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}
const clock=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const frameRate=new FrameRate()
const zoneCue=new ZoneNotice()
let fpsLabel:HTMLElement
let frameLabel:HTMLElement
let miniAt=-Infinity,miniActor='',miniMode:MapId|undefined
let compassStep=NaN,compassBearing=NaN
function resetFps(){
  frameRate.reset()
  fpsLabel.textContent='-- FPS'
  frameLabel.textContent=''
}
function updateFps(now:number){
  const hidden=!controls.prefs.showFps
  if(fpsLabel.hidden!==hidden){
    fpsLabel.hidden=frameLabel.hidden=hidden
    resetFps()
    // The initial synchronous draw still includes loading and shader compilation.
    return
  }
  if(hidden)return
  const fps=frameRate.sample(now)
  if(fps!==undefined){
    const rate=(fps<1?'<1':Math.round(fps))+' FPS'
    const frame=Math.round(frameRate.slowFrameMs??0)+' ms P95'
    if(fpsLabel.textContent!==rate)fpsLabel.textContent=rate
    if(frameLabel.textContent!==frame)frameLabel.textContent=frame
  }
}
export function initHud(){
  initMedicineTimer()
  miniAt=-Infinity
  compassStep=compassBearing=NaN
  el('hud').innerHTML=`<div id="compass"><div>${'<span></span>'.repeat(11)}</div><b></b></div><div id="status"></div><div id="feed"></div><canvas id="mini" width="300" height="300"></canvas><div id="zone"></div><div id="roster"></div><div id="loadoutRail"></div>
    <div id="vitals"><div class="readout"><div id="wornHud"></div><div id="ammo"></div><div id="condition"></div></div><div id="meters"></div></div><div id="prompt"></div><div id="marks"></div><div id="reticle"></div><div id="coverDot" hidden></div><div id="notice"></div><div id="personalNotice" role="status" aria-live="polite"></div><div id="combatHints"><div id="hitLabel"></div><div id="reloadNotice"></div></div><div id="damage"></div><div id="flash"></div>`
  el('hud').insertAdjacentHTML('beforeend','<div id="throwWheel" hidden></div><div id="throwTimer" hidden></div>')
  el('flash').insertAdjacentHTML('beforebegin','<div id="exposure"></div><canvas id="afterimage" width="480" height="270"></canvas>')
  el('hud').insertAdjacentHTML('beforeend','<div id="metrics"><span id="fps" hidden></span><span id="frameMs" hidden></span><span id="ping"></span></div>')
  el('exposure').insertAdjacentHTML('beforebegin','<div id="flightHud" hidden></div>')
  fpsLabel=el('fps')
  frameLabel=el('frameMs')
  frameLabel.title=t('95th-percentile frame time')
  resetFps()
  document.addEventListener('visibilitychange',resetFps)
}
function exposure(s:State,p:Player){
  const inside=s.areas.some(a=>a.kind==='rift'&&Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<=a.radius)
  const border=el('exposure')
  border.classList.toggle('charged',inside)
  border.classList.toggle('burning',!!p.burn)
  const ghost=el('afterimage') as HTMLCanvasElement
  if(p.flash>1&&!ghost.dataset.active){
    const ctx=ghost.getContext('2d')!
    ctx.drawImage(el('arena') as HTMLCanvasElement,0,0,ghost.width,ghost.height)
    ghost.dataset.active='1'
  }
  if(!p.flash)delete ghost.dataset.active
  ghost.style.opacity=String(ghost.dataset.active?Math.min(.52,p.flash*.68):0)
  el('flash').style.opacity=String(Math.min(p.flash,1))
}
function throwHud(p:Player){
  const wheel=controls.wheel,ring=el('throwWheel')
  ring.hidden=!wheel
  if(wheel){
    const ids=wheelItems(wheel.kind),selected=ids[wheel.index]
    if(ring.dataset.kind!==wheel.kind)ring.dataset.kind=wheel.kind
    const sectors=ids.map((id,index)=>{
      const angle=360*index/ids.length
      const available=controls.wheelAvailable(p,wheel.kind,id)
      return `<div data-item="${id}" class="sector${selected===id?' selected':''}${available?'':' depleted'}" style="--angle:${angle}deg">
        <div>${itemArt(id)}<b>${p.bag[id]||0}</b></div></div>`
    })
    const label=selected?items[selected].name:wheel.kind==='healWheel'?'Medicine wheel':'Throwable'
    const hint=!selected?wheel.code.startsWith('touch:')?'Drag to choose':'Move or scroll':
      !controls.wheelAvailable(p,wheel.kind,selected)?'Cannot use':wheel.latched?'Click to use':'Release to use'
    html('throwWheel',sectors.join('')+`<strong>${t(label)}${wheel.kind==='healWheel'?'<small>'+t(hint)+'</small>':''}</strong>`)
  }
  const timer=el('throwTimer'),task=p.task
  timer.hidden=task?.kind!=='cook'||!task.armed
  if(!timer.hidden&&task){
    timer.classList.toggle('urgent',task.time<=1)
    html('throwTimer',`<div>${t('Time left')}</div><strong>${(Math.ceil(task.time*10)/10).toFixed(1)}</strong> s
      <div class="bar"><i style="width:${task.time/task.duration*100}%"></i></div>`)
  }
}
const notices=new PersonalNotices()
function ownNotices(s:State,p:Player,me:Player){
  const rows=notices.read(s,me)
  const panel=el('personalNotice')
  const key=p.id===me.id&&rows.length?[s.matchId,me.id,t('You eliminated'),...rows.map(row=>row.id)].join(':'):''
  if(panel.dataset.key===key)return
  panel.dataset.key=key
  if(!key){panel.replaceChildren();return}
  panel.replaceChildren(...rows.map(row=>{
    const line=document.createElement('div')
    line.className=row.kind
    const action=document.createElement('strong')
    action.textContent=t(row.kind==='down'?'You knocked down':'You eliminated')
    const name=document.createElement('bdi')
    name.textContent=row.name
    line.append(action,name)
    return line
  }))
}

function html(id:string,v:string){
  const e=el(id)
  if(e.dataset.value===v)return
  e.dataset.value=v
  e.innerHTML=v
}
export function hud(s:State,p:Player,me:Player,ping:string,project:(point:Vec)=>{x:number;z:number}|null,viewYaw:number,focalLength:number,now:number,contact:{x:number;z:number}|null,sandbox?:{flying:boolean}){
  const mode=s.config.mode,map=mapId(s.config),mini=el<HTMLCanvasElement>('mini'),full=el<HTMLCanvasElement>('fullmap')
  const showMap=controls.prefs.showMap
  const paintMini=showMap&&(now-miniAt>=32||p.id!==miniActor||map!==miniMode)
  // Read geometry before the compass and other HUD writes in this frame.
  const miniWidth=paintMini?(mini.clientWidth||mini.width):0,fullWidth=full?.clientWidth
  updateFps(now)
  updateMovementCourse(s,me)
  el('compass').hidden=!controls.prefs.showCompass
  el('feed').hidden=!controls.prefs.showFeed
  mini.hidden=!showMap
  const w=p.slots[p.slot]
  const g=w?guns[w.id]:null
  const bearing=(Math.round(viewYaw*180/Math.PI)%360+360)%360
  if(controls.prefs.showCompass&&bearing!==compassBearing){
    const root=el('compass'),rail=root.firstElementChild as HTMLElement
    const center=Math.round(bearing/15)*15
    if(center%360!==compassStep){
      compassStep=center%360
      for(let i=-5;i<=5;i++){
        const d=(center+i*15+360)%360,mark=rail.children[i+5]!
        mark.classList.toggle('direction',d%45===0)
        mark.textContent=['N','NE','E','SE','S','SW','W','NW'][d/45]||String(d)
      }
    }
    compassBearing=bearing
    rail.style.transform=`translateX(${(center-bearing)*3}px)`
    root.lastElementChild!.textContent=String(bearing)
  }
  const touch=!!document.getElementById('stick')
  const plan=mode==='br'&&!sandbox?zonePlan(s.config.seed,s.time,s.config.brMap):null
  if(plan){
    const {closing,done,pending,seconds,phase}=plan
    const exposure=p.alive?p.zoneExposure:undefined
    el('zone').classList.toggle('blue-exposed',!!exposure)
    const timer=done?t('Final zone'):pending?t('First zone'):closing?t('Shrinking'):t('Zone waiting')
    html('zone',`<strong>${done?'':clock(seconds)}</strong><span>${done||pending?timer:`${phase+1} · ${timer}`}</span>${exposure?`<b title="${t('Blue zone damage')}">×${zoneMultiplier(exposure).toFixed(1)}</b>`:''}`)
  }else if(sandbox){
    const key=controls.prefs.bind.trainingHelper.keys.find(Boolean)
    html('zone',!touch&&key?`<b>${esc(short(key))}</b><span>${t('Sandbox panel')}</span>`:'')
  }else if(mode==='training'&&controls.prefs.showMap){
    const key=controls.prefs.bind.map.keys.find(Boolean)
    html('zone',touch?t('Tap to travel'):key?`<b>${esc(short(key))}</b><span>${t('Fast travel')}</span>`:'')
  }else html('zone','')
  const status=sandbox?`${t('Sandbox')} &nbsp; ${icon('Bot',16)} ${s.players.filter(v=>v.bot&&v.alive).length}`:isDuel(s.config)?`<b>${s.players[0].kills} : ${s.players[1].kills}</b> &nbsp; ${t('First to {0}',pointsToWin(s.config))} · ${clock(s.remaining)}`:
    mode==='ffa'?`<b>#${arenaRanks(s).findIndex(v=>v.id===me.id)+1}</b> &nbsp; ${clock(s.remaining)}`:
    mode==='tdm'?`<b>${s.scores[0]}</b> / ${s.scores[1]} &nbsp; ${clock(s.remaining)}`:mode==='br'?`${s.players.filter(v=>v.alive).length} ${t('alive')} &nbsp; &middot; &nbsp; ${icon('CircleDot',16)} ${Math.ceil(s.zone.radius)}m`:modes[mode].title
  html('ping',t(ping))
  html('status',sandbox||isDuel(s.config)?status:`${status} &nbsp; ${icon('Skull',16)} ${me.kills}${mode==='ffa'?' / '+SCORE_LIMIT:''}`)
  const name=(id?:string)=>esc(s.players.find(v=>v.id===id)?.name||'Rift')
  const recent=s.events.filter(e=>e.time>s.time-5)
  html('feed',recent.filter(e=>e.kind==='kill'||e.kind==='down'||e.kind==='drop').slice(-5).map(e=>e.kind==='drop'?`<div>${t('Supply drop')}</div>`:`<div>${name(e.owner)} ${icon(e.kind==='kill'?'Skull':'Minus',14)} ${name(e.target)}</div>`).join(''))
  ownNotices(s,p,me)
  const signals=teamSignals(s,p)
  // A peripheral map does not need hundreds of 2D repaints per second.
  // Aim, nearby prompts and the interactive full map still update each frame.
  if(!showMap)miniAt=-Infinity
  else if(paintMini){
    miniActor=p.id
    miniMode=map
    miniAt=now
    mapDraw(mini,s,p,false,signals,miniWidth,!!sandbox)
  }
  if(full){
    mapDraw(full,s,p,true,signals,fullWidth,!!sandbox)
    markerReadout(s,p,signals)
  }
  const team=s.players.filter(q=>q.team===p.team&&q.id!==p.id)
  html('roster',team.map((q,i)=>`<div class="${!q.alive?'out':q.down?'down':''}"><span style="background:${allyColors[i%allyColors.length]}">${i+1}</span><bdi>${q.down?' + ':''}${esc(q.name)}</bdi><div class="bar"><i style="width:${q.alive?q.hp:0}%"></i></div></div>`).join(''))
  const pins=signals.map(({point,kind,color,label})=>{
    const y=point.y??Math.max(0,roadHeight(mapId(s.config),point.x,point.z))+2
    const pos=project({x:point.x,y,z:point.z})
    if(!pos||pos.x<.04||pos.x>.96||pos.z<.15||pos.z>.9)return ''
    const d=Math.round(Math.hypot(point.x-p.x,point.z-p.z))
    return `<span class="worldPin" data-kind="${kind}" style="left:${pos.x*100}%;top:${pos.z*100}%;color:${color}">${icon(kind==='loot'?'Package':kind==='enemy'?'TriangleAlert':'MapPin',19)}${kind==='marker'?'':esc(label)+' · '}${d} m</span>`
  }).join('')
  html('marks',pins+team.filter(q=>q.alive&&q.motion!=='plane').map(q=>{
    const pos=project({...q,y:q.y+2.4})
    return pos?`<span style="left:${pos.x*100}%;top:${pos.z*100}%">${q.down?'+ ':''}${esc(q.name)}</span>`:''
  }).join(''))
  const descent=sandbox?.flying?null:flightReadout(s,p)
  showFlightHud(el('flightHud'),descent)
  el('hud').classList.toggle('airborneLook',p===me&&p.alive&&flightLookAvailable(p.motion))
  const car=s.cars.find(c=>c.id===p.car)
  el('hud').classList.toggle('inCar',!!car)
  el('hud').classList.toggle('atWheel',!!car&&!p.seat)
  el('hud').classList.toggle('roadIgnition',!!car&&!p.seat&&hasRoadEngine(car))
  el('hud').classList.toggle('inBike',car?.kind==='bike')
  el('hud').classList.toggle('engineOff',!!car?.engineOff)
  const piloting=car?.kind==='glider'&&!p.seat&&p===me&&!car.flooded&&car.hp>0
  el('hud').classList.toggle('piloting',piloting)
  const motion=car?p.seat?'Passenger':'Driver':p.motion==='ground'?p.stance:p.motion
  const perks=boostPerks(p.boost)
  const pace=Number(((perks.speed-1)*100).toFixed(1))
  const activePace=!p.down&&p.motion==='ground'&&pace>0&&!['heal','boost','revive','land'].includes(p.task?.kind??'')
  const energy=Math.ceil(p.boost)
  const breath=p.motion==='swim'||car?oxygenHud(p):p===me&&!controls.wheel?focusHud(p,touch?undefined:keysWithFallback(controls.prefs,'focus','sprint').find(Boolean)):''
  const auxiliary=!!sandbox?.flying||!!car||p.motion==='swim'||p.motion==='plane'||!!descent
  el('hud').classList.toggle('auxiliary',auxiliary)
  const rail=touch
    ? (p===me&&!descent&&!car?.flip?touchSlots(p,s.config.mode):'')
    : (auxiliary?'':slotHud(p,controls.prefs.bind))
  html('loadoutRail',rail)
  html('wornHud',wornHud(p,motion))
  html('condition',`${activePace?`<span class="boost-pace" title="${t('Boost')} +${pace}%">${icon('Zap',13)} +${pace}%</span>`:''}${breath||(!auxiliary&&p.alive&&!p.down?idleLungs:'')}<b>${Math.ceil(p.hp)}</b>`)
  const cancel=touch?undefined:controls.prefs.bind.cancel.keys.find(Boolean)
  const usingMedicine=updateInventoryMedicine(p===me?me:undefined,cancel?short(cancel):'')
  const medicine=p===me&&p.alive&&!p.down&&p.task?.target&&(p.task.kind==='heal'||p.task.kind==='boost')?
    medicineOutcome(p,p.task.target):undefined
  const preview=(stat:'hp'|'boost')=>medicine?.stat===stat?medicine.value:undefined
  const pending=(current:number,expected?:number)=>expected===undefined?'':`<span class="medicine-preview" aria-hidden="true" style="left:${current}%;width:${expected-current}%"></span>`
  const health=Math.ceil(p.hp),expectedHp=preview('hp'),expectedBoost=preview('boost')
  const description=(current:number,expected?:number)=>expected===undefined?'':` aria-valuetext="${esc(t('{0}, expected after use: {1}',current,Math.ceil(expected)))}"`
  html('meters',`<div class="bar energy boost-gauge" role="meter" aria-label="${t('Boost')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${energy}"${description(energy,expectedBoost)}><i style="width:${p.boost}%"></i>${pending(p.boost,expectedBoost)}</div>
    <div class="bar health-gauge" role="meter" aria-label="${t('Health')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${health}"${description(health,expectedHp)}><i style="width:${p.hp}%;background:${p.hp<35?'#ff522c':'white'}"></i>${pending(p.hp,expectedHp)}</div>`)
  if(sandbox?.flying){
    const height=Math.max(0,Math.round(p.y-landingHeight(s,p.x,p.z,p.y)))
    const lift=touch?'':'<kbd>Space</kbd> ↑ &nbsp; <kbd>C</kbd> ↓ &nbsp; '
    html('ammo',`${lift}${t('Above ground')} <strong>${height}</strong> m`)
  }else if(car){
    const spec=vehicleSpec(car)
    const occupied=new Set(s.players.filter(a=>a.alive&&a.car===car.id).map(a=>a.seat))
    const seats=Array.from({length:spec.seats},(_,n)=>
      `<i class="${n===p.seat?'current':occupied.has(n)?'taken':p.seatReturn?.left[n]?'cooling':''}"></i>`
    ).join('')
    const glide=car.kind==='glider'&&!car.flooded
    const height=glide?Math.max(0,Math.round(car.y-Math.max(0,terrainRoadHeight(s,car.x,car.z)))):0
    const rowing=car.kind==='raft'&&p.aim==='hip'
    const status=rowing?(p.seat?t('Tap forward to paddle'):t('Paddle')):glide&&!car.handbrake?`${t('Throttle')} ${Math.round((car.power??0)*100)}% · ${height}m`:
      car.flooded?t('Flooded'):car.flip?t(Math.abs(car.flip)<Math.PI?'Rolling':'Overturned'):car.handbrake?t('Handbrake on'):car.engineOff?t('Engine off'):
      !p.seat&&p===me&&controls.on('brake')?t('Braking'):car.boosting?t('Accelerating'):''
    el('hud').classList.toggle('parked',!!car.handbrake)
    const equipped=!car.flooded&&p.seat&&!rearSeatAllowed(car,p)?`<div>${t('Rear seat: SMG or pistol')}</div>`:
      !rowing&&!car.flooded&&p.seat&&w&&g?.mag?`<div>${t(g.name)} &nbsp; ${w.ammo} / ${reserveLabel(p,w.id,s.config.mode)}</div>`:''
    if(car.kind==='bike')html('ammo',`<div>${t(spec.name)}${status?' · '+status:''}</div>`)
    else html('ammo',`<div>${t(spec.name)} ${occupied.size}/${spec.seats}${status?' · '+status:''}</div>${equipped}<div class="cluster">${vehicleMeters(car)}<div class="seatPlan${car.kind==='motorcycle'||car.kind==='buggy'||glide?' tandem':''}">${seats}</div><div>${car.speed<-.1?'R ':''}<strong>${Math.round(Math.abs(car.speed)*3.6)}</strong> km/h</div></div>
      <div class="bar"><i style="width:${Math.max(0,100*car.hp/spec.hp)}%;background:${car.hp<.28*spec.hp?'#ff7350':'#8fead8'}"></i></div>`)
  }else if(p.motion==='swim'){
    const depth=Math.max(0,SUBMERGED_Y-p.y),air=p.air??MAX_AIR
    const key=(id:'dive'|'slot3')=>{
      const code=controls.prefs.bind[id].keys.find(Boolean)
      return code&&!touch?`<kbd>${esc(short(code))}</kbd> `:''
    }
    const ready=surfaceSidearm(p)
    const equipment=ready&&w&&g?`<div>${t(g.name)} &nbsp; ${w.ammo} / ${reserveLabel(p,w.id,s.config.mode)}</div>`:
      !depth&&p===me&&!p.down&&!p.task&&p.slot!==3&&hasSidearm(p)?`<div>${key('slot3')}${t(guns[p.slots[3]!.id].name)}</div>`:''
    const dive=p===me&&!p.down&&!depth?`${key('dive')}${t('Dive')}`:t('Surface')
    html('ammo',`<div>${depth?icon('ChevronDown',16)+' '+depth.toFixed(1)+' m':dive}</div>${equipment}
      <div class="breath" style="color:${air<5?'#ff896d':'#ccfaff'}">${t('Air')} <strong>${Math.ceil(air)}</strong> s</div>`)
  }else if(p.motion==='plane'){
    const height=Math.max(0,Math.round(p.y-landingHeight(s,p.x,p.z)))
    const pin=s.markers[p.id]
    const info=pin?approach(s,pin):t('Exit in {0}s',Math.max(0,Math.ceil(s.flight.duration-Math.max(s.time,0))))
    html('ammo',`<div>${icon('Plane',18)} ${info}</div><strong>${height}</strong> m`)
  }else if(descent){
    html('ammo','')
  }else{
    html('ammo',activeHud(p,s.config.mode))
  }
  const rescuer=p.down?reviverFor(s,p):undefined
  const task=rescuer?.task??p.task
  throwHud(p)
  const interact=!sandbox?.flying&&p===me&&me.alive&&(!car||p.aim==='hip')?promptFor(s,p):''
  const key=short(controls.prefs.bind.interact.keys.find(Boolean)||'')
  const phase=rescuer?'Being revived by {0}':task?.kind==='revive'?'Reviving {0}':task?.kind==='reload'?(task.rounds?'Loading rounds':task.empty?'Empty reload':'Partial reload'):
    task?.kind==='switch'&&task.stow!==undefined?(task.duration-task.time<task.stow?'Stow':'Drawing weapon'):task?.kind
  const service=!sandbox?.flying&&p===me&&!controls.wheel?esc(repairHint(s,p,short(controls.prefs.bind.ads.keys.find(Boolean)||''),touch)):''
  const label=task?.kind==='repair'&&service?service:task?.kind==='revive'?t(phase!,name(rescuer?.id??task.target)):t(phase??'')
  const standard=usingMedicine||['cook','meleeThrow'].includes(task?.kind??'')||controls.wheel?'':task?`${label} ${task.time.toFixed(1)}<div class="bar energy"><i style="width:${100*(1-task.time/task.duration)}%"></i></div>`:interact?`${touch?'':'<kbd>'+esc(key)+'</kbd> '}${esc(promptLabel(interact))}`:''
  const prompt=service&&!task?service+(standard?'<br><small>'+standard+'</small>':''):standard
  if(piloting&&!task){
    const binding=(id:'sprint'|'walk'|'forward'|'back'|'left'|'right'|'brake')=>esc(short(controls.prefs.bind[id].keys.find(Boolean)||''))
    const lever=touch?'＋/−':short(keysWithFallback(controls.prefs,'throttleUp','sprint').find(Boolean)??'')+'/'+short(keysWithFallback(controls.prefs,'throttleDown','walk').find(Boolean)??'')
    const instruction=car.airborne
      ? touch?t('Pitch / Bank'):`${binding('forward')}/${binding('back')} ${t('Pitch')} · ${binding('left')}/${binding('right')} ${t('Bank')}`
      : touch?'↓ '+t('Lift'):`${binding('back')} ${t('Lift')} · ${binding('brake')} ${t('Brake')}`
    html('prompt',`<small>${lever} ${t('Throttle')} · ${instruction}</small>${prompt&&(interact==='Exit glider'||!car.airborne&&Math.abs(car.speed)<=8)?'<br>'+prompt:''}`)
  }else html('prompt',task?.kind==='reload'?'':prompt)
  html('reloadNotice',task?.kind==='reload'?prompt:'')
  const warning=!!plan&&p.alive&&!!p.zoneExposure
  const notice=s.phase==='countdown'?String(Math.ceil(-s.time)):!me.alive&&me.respawn>=0&&mode!=='br'?t('Respawn')+' '+Math.max(0,Math.ceil(me.respawn)):p.down?t('Downed'):warning?t('Outside zone'):p.protection>0?t('Protected')+' '+Math.ceil(p.protection):''
  const cue=plan?zoneCue.read(s.matchId,plan,!!notice||s.phase!=='playing'||!p.alive||!!controls.wheel||!!task||!el('overlay').hidden):''
  html('notice',notice||(cue?'<span class="zoneCue">'+esc(cue)+'</span>':''))
  const hit=recent.some(e=>e.kind==='hit'&&e.owner===p.id&&s.time-e.time<.22)
  if(mode==='training'){
    tourHud(s,p,project,viewYaw)
    const hits=recent.filter(e=>e.kind==='hit'&&e.owner===p.id&&e.zone&&s.time-e.time<1.3)
    const last=hits.at(-1)
    const group=hits.filter(e=>e.time===last?.time&&e.target===last.target)
    const value=group.reduce((sum,e)=>sum+(e.value??0),0)
    html('hitLabel',last?`${[...new Set(group.map(e=>t(e.zone!)))].join(' / ')} &middot; ${Math.round(last.travel??0)} m &middot; ${value.toFixed(1)}`:'')
  }else html('hitLabel','')
  const hurt=recent.some(e=>(e.kind==='hit'&&e.target===p.id||e.kind==='crash'&&car&&Math.hypot(car.x-e.x,car.z-e.z)<4)&&s.time-e.time<.38)
  el('damage').style.opacity=hurt?'1':warning?'.5':'0'
  exposure(s,p)
  el('hud').classList.toggle('swimming',p.motion==='swim')
  const reticle=el('reticle')
  reticle.className=p.wallPose?'dot obstructed'+(p.wallPose>0?' raised':''):(hit?'hit ':'')+(p.aim==='ads'?(p.zoom>=2?'scope':'dot'):'')
  if((g?.category==='Sniper'||g?.category==='DMR')&&reticle.classList.contains('scope'))reticle.classList.add('openView')
  const bloom=w?.id==='orb'&&!p.task&&!p.down&&p.motion==='ground'
  if(bloom)reticle.className='dot'
  html('reticle',bloom?bloomDial(w.mode):p.wallPose?icon('ChevronDown',21):'')
  // Show the moving hip gap on the first coasting frame, or while a valid
  // trigger is held. Body carry may still be settling in either case.
  const lowered=p.sprint&&sprintCarry(p)&&!(p.trigger&&canSprintFire(p))
  reticle.hidden=usingMedicine||['plane','fall','chute'].includes(p.motion)||p.motion==='swim'&&!surfaceSidearm(p)||
    !!car&&p.aim==='hip'||!p.alive||lowered
  showScope(reticle,w,p.zoom)
  const dot=el('coverDot')
  dot.hidden=reticle.hidden||!contact
  if(contact){
    dot.style.left=contact.x*100+'%'
    dot.style.top=contact.z*100+'%'
  }
  const gap=p.aim==='ads'||!g?.mag?6:Math.min(64,Math.max(4,Math.round(focalLength*Math.tan(handling(p).spread))))
  reticle.style.setProperty('--gap',gap+'px')
}
