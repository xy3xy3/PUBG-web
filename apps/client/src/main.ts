import {retryLanding} from './trainingTours.js'
import {BotView} from './botView.js'
import {flightLookAvailable,returnLookYaw} from './aerialCamera.js'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow/latin-600.css'
import './style.css'
import {startPilot} from './pilot.js'
import './game.css'
import './exteriorExplorer.css'
import './inventoryMobile.css'
import './fieldHud.css'
import './touchHud.css'
import {editProfile,lobby,profile,config,matchConfig,pickDrop,mapTitle,options,connection} from './lobby.js'
import {armory} from './armory.js'
import {createSandboxGame,sandboxPlayer} from '@rift/game'
import {SandboxControls,sandboxMaps} from './sandbox.js'
import {trainingHelper} from './trainingHelper.js'
import {RangeDrill,type DrillMode} from './rangeDrill.js'
import {IndoorDrill,type IndoorDistance} from './indoorDrill.js'
import {indoorMenu,indoorHud} from './indoorPanel.js'
import {drillMenu,drillHud,finishDrill} from './drillPanel.js'
import {matchKit,saveStartingKit,tdmKit} from './presets.js'
import {rooms,listings,party,copyInvite,inviteCode,peerInviteCode,peerConnecting,management,clearRoomUI} from './rooms.js'
import {el,modal,hide,icon,toast,modes} from './ui.js'
import {preferredLanguage,setLanguage,t} from './i18n.js'
import {Network} from './network.js'
import {capture,controls,settingsAction,settings,saveSettings} from './settings.js'
import {chord,type InputMode} from './controls.js'
import {canPractice,canTravelTraining,createGame,step,nearby,isArena,isDuel,mapId,mapNames,NETWORK_HZ,type Config,type State,type Player} from '@rift/game'
import {FrameLimiter} from './frameLimit.js'
import {AdaptiveResolution} from './adaptiveResolution.js'
import {LocalFrames} from './frames.js'
import {initHud,hud} from './hud.js'
import {openTactical} from './tactical.js'
import {accessibleTrunk,refuelTarget,foldableBike} from '@rift/game'
import {inventory,loadouts} from './panels.js'
import {watchPack} from './watchPack.js'
import {opensContainer} from './lootGroups.js'
import {Observer,galleryViewer,canReport,record,updateRecord,result} from './standings.js'
import {career,showResult,scores,liveScores,spectatorBar} from './scoreboard.js'
import type {Renderer} from './render.js'
import {Sound} from './audio.js'
import {touch} from './touch.js'
import {touchMode} from './mobileInput.js'
import {fullscreenTool,syncFullscreen,toggleFullscreen} from './fullscreen.js'

const net=new Network(), sound=new Sound()
const arena=el<HTMLCanvasElement>('arena')
let renderer:Renderer|undefined,state:State|undefined
let view='home', playerId='', online=false, previous=0, carry=0, inventoryVersion=''
let observer=new Observer()
let sandbox:SandboxControls|undefined
let disposeExterior:(()=>void)|undefined
let exteriorLoading:AbortController|undefined
const botView=new BotView()
let animation=0, lastBoard=0, reported=false, observing=false
let creating=false,creatingHosted=false
let frames=new LocalFrames()
const matchFrames=new FrameLimiter()
const resolution=new AdaptiveResolution()
let gallery:Player|undefined
const me=()=>gallery??state!.players.find(p=>p.id===playerId)!
const deploymentKit=()=>({...matchKit(profile.kit),appearance:profile.appearance})
const localPlayer=()=>({name:profile.name,id:'local',team:0,kit:deploymentKit()})
controls.player=()=>state&&me()
controls.vehicle=()=>{
  const car=controls.player()?.car
  return car?state?.cars.find(c=>c.id===car):undefined
}
const playing=()=>view==='match'
const inGame=()=>playing()||view==='spectating'
let resetTouch:(()=>void)|undefined
function setView(name:string){
  if(playing()&&name!==view){resetTouch?.();sandbox?.clear()}
  view=name
  el('home').inert=name==='exteriorPicker'||name==='exteriorLoading'||name==='exterior'
  document.documentElement.classList.toggle('gameInput',inGame())
}
function lock(){
  if(!document.pointerLockElement&&arena.requestPointerLock&&!touchMode())
    arena.requestPointerLock()?.catch(()=>{})
}
function panel(name:string){
  setView(name)
  controls.clear(!!state&&name!=='home'&&name!=='result',name==='map'&&!observing?'map':name==='inventory')
  document.exitPointerLock?.()
}
function resume(){
  if(state?.phase==='over'){leave();return}
  if(view==='rooms')net.unlist()
  if(view==='party')clearRoomUI()
  hide()
  if(!state){
    sound.stop()
    setView('home')
    mapTitle()
    if(net.room||net.hosted){net.leave()}
    return
  }
  el('hud').hidden=false
  setView(observing?'spectating':'match')
  if(!observing)lock()
}
function pause(){
  panel('pause')
  modal(online?'Match menu':'Paused',`<div class="pause">
    ${state?.config.mode==='training'?`<button data-do="trainingHelper">${icon('Package')}${t('Training helper')}</button><button data-do="bench">${icon('SlidersHorizontal')}${t('Range bench')}</button>`:''}
    ${sandbox?`<button data-do="sandboxPanel">${icon('SlidersHorizontal')}${t('Sandbox panel')}</button>`:''}
    <button data-do="close">${icon('Play')}${t('Resume')}</button><button data-do="settings">${icon('Settings')}${t('Settings')}</button>
    <button data-do="scores">${icon('Trophy')}${t('Scoreboard')}</button><button data-do="leave">${icon('LogOut')}${t('Leave match')}</button>
    </div>${state&&!gallery&&isArena(state.config.mode)?loadouts(me()):''}`,false,fullscreenTool())
}
let drill:RangeDrill|undefined
let indoor:IndoorDrill|undefined
function clearDrill(){
  drill=undefined
  indoor=undefined
  el('drillStats')?.remove()
}
function chooseDrill(mode?:DrillMode){
  if(!state||online||state.config.mode!=='training'||view!=='bench')return
  if(mode){
    const p=me()
    const next=new RangeDrill(mode,state,p.id)
    const travel=canTravelTraining(p)
    // Retry can coincide with a pending action frozen by the result screen.
    // Let it finish in place instead of trying an invalid fast travel.
    if(!canPractice(p)||(!travel&&!next.inRange(p))){toast('Range unavailable');return}
    controls.clear()
    controls.yaw=controls.pitch=0
    if(travel)controls.commands.push({op:'practice',id:'station:range'})
    clearDrill()
    drill=next
  }else clearDrill()
  resume()
}
function chooseIndoor(distance?:IndoorDistance){
  if(!state||online||state.config.mode!=='training'||view!=='bench')return
  if(distance!==undefined){
    const p=me()
    const next=new IndoorDrill(distance,state,p.id)
    if(!canPractice(p)||(!next.inRange(p)&&!canTravelTraining(p))){toast('Range unavailable');return}
    controls.clear()
    controls.yaw=controls.pitch=0
    if(!next.inRange(p))controls.commands.push({op:'practice',id:'station:indoor-range'})
    clearDrill()
    indoor=next
  }else clearDrill()
  resume()
}
function openSandbox(){
  if(!sandbox||observing||!['match','pause','sandbox'].includes(view))return
  if(view==='sandbox'){resume();return}
  panel('sandbox')
  sandbox.open(resume)
}
function openTrainingHelper(){
  if(state?.config.mode!=='training'||observing)return
  if(view==='trainingHelper'){resume();return}
  if(!canPractice(me())){toast('Range unavailable');return}
  panel('trainingHelper')
  trainingHelper(me(),controls.prefs,saveSettings,command=>{
    if(state?.config.mode!=='training'||view!=='trainingHelper'||!canPractice(me())){toast('Range unavailable');return}
    controls.commands.push(command)
    resume()
  })
}
function rangeBench(){
  if(state?.config.mode!=='training'||observing)return
  if(view==='bench'){resume();return}
  if(!canPractice(me())){toast('Range unavailable');return}
  panel('bench')
  armory({state,player:me(),apply:id=>{
    if(!state||!canPractice(me())){toast('Range unavailable');return}
    controls.commands.push({op:'practice',id})
    resume()
  }})
  if(!online){drillMenu(!!drill,chooseDrill);indoorMenu(indoor,chooseIndoor)}
}
function leave(){
  clearDrill()
  cancelAnimationFrame(animation)
  panel('home')
  clearRoomUI()
  hide()
  sandbox=undefined
  state=undefined
  gallery=undefined
  renderer?.dispose()
  renderer=undefined
  arena.hidden=el('hud').hidden=true
  el('home').hidden=false
  controls.commands=[]
  controls.waypoint=undefined
  sound.stop()
  if(online||net.room||net.hosted)net.leave()
  online=false
  lobby()
}
async function start(s:State,id:string){
  online=id!=='local'
  state=s
  playerId=id
  gallery=galleryViewer(s,id,net.room)
  controls.clear()
  controls.followWing(me())
  controls.yaw=me().yaw
  controls.pitch=me().pitch
  controls.fpp=false
  carry=0
  observer=new Observer()
  observing=!!gallery
  reported=false
  frames=new LocalFrames()
  matchFrames.reset()
  resolution.reset()
  initHud()
  el('hud').classList.remove('expandedMini')
  el('hud').insertAdjacentHTML('beforeend','<div id="observer" hidden></div>')
  resetTouch=touch(arena,()=>playing()&&state?me():undefined,s.config.mode==='training')
  // Never infer sandbox authority from a normal BR config or interpolated frame.
  const creative=online?!net.hosted&&!!s.sandbox:sandboxPlayer(s)?.id===id
  sandbox=creative?new SandboxControls(s,playing,online?net:undefined):undefined
  // Keep touch targets above whichever status block is present, including vehicles.
  if(resetTouch)el('vitals').prepend(el('loadoutRail'))
  arena.hidden=el('hud').hidden=false
  el('home').hidden=true
  setView('loading')
  const layout=mapId(s.config)
  mapTitle(s.config)
  el('overlay').hidden=false
  el('overlay').style.setProperty('--preview',`url('/lobby/${layout}.jpg')`)
  el('overlay').innerHTML=`<section class="loading" role="status">
    <div class="eyebrow"><i></i> ${sandbox?t('Sandbox'):modes[s.config.mode].title}</div>
    <h2>${t(isDuel(s.config)?'Duel Hall':mapNames[layout])}</h2><progress id="assetProgress" aria-label="${t('Loading terrain')}"></progress>
    <div class="row"><span>${t(online?'Connected':'Local match')} &nbsp; / &nbsp; ${s.players.length} ${t('deployed')}</span><strong id="assetCount">${t('Loading')}</strong></div></section>`
  if(!online)lock()
  try{
    const {Renderer}=await import('./render.js')
    if(state!==s)return
    const current=renderer=new Renderer(arena)
    await current.prepare(layout,(count,total)=>{
      if(state!==s)return
      const bar=el<HTMLProgressElement>('assetProgress')
      bar.max=total
      bar.value=count
      el('assetCount').textContent=Math.round(count/total*100)+'%'
    })
    if(state!==s)return
    setView(observing?'spectating':'match')
    previous=performance.now()
    frame(previous)
    if(inGame())hide()
  }catch(e){
    if(!state)return
    leave()
    toast(e instanceof Error?e.message:'Match assets unavailable')
  }
}
function report(s:State,p:Player,board=false){
  panel('result')
  el('hud').hidden=true
  showResult(s,p,online,board)
}
function finish(s:State,p:Player){
  reported=true
  if(!sandbox&&!isDuel(s.config)){
    const next=updateRecord(record(localStorage.getItem('career')),result(s,p))
    localStorage.setItem('career',JSON.stringify(next))
  }
  report(s,p,view==='result'&&!!el('standings'))
  if(s.phase==='over')sound.stop()
}
function frame(now:number){
  if(!state||!renderer)return
  const dt=Math.max(0,Math.min(.25,(now-previous)*.001))
  previous=now
  const tick=1/NETWORK_HZ
  const paused=!online&&(view==='pause'||view==='settings'||view==='bench'||view==='trainingHelper'||view==='sandbox')
  let inputMode:InputMode=view==='map'&&!observing?'map':view==='inventory'?'inventory':!playing()
  if(!paused)carry+=dt
  while(carry>=tick){
    carry-=tick
    const input=controls.sample(inputMode)
    if(online)sandbox?.addLift(input)
    // Resolve once after key binding / touch processing, before any server-side pickup.
    if(playing()&&input.actions.includes('interact')&&opensContainer(state,me())){
      input.actions=input.actions.filter(a=>a!=='interact')
      controls.ui('inventory')
      inputMode='inventory'
    }
    if(online){
      const lastTurn=gallery?undefined:net.tick(input)
      if(lastTurn!==undefined)controls.landWing(lastTurn)
    }else {
      const underCanopy=me()?.motion==='chute'
      if(carry<tick)frames.capture(state)
      step(state,{[playerId]:input},tick)
      if(indoor&&!indoor.update(state))clearDrill()
      if(drill){
        const status=drill.update(state)
        if(status!=='active'){
          const run=drill
          clearDrill()
          if(status==='complete'){
            carry=0
            panel('bench')
            finishDrill(run,()=>chooseDrill(run.mode))
          }else toast('Challenge ended')
        }
      }
      if(state.config.mode==='br'){
        const pilot=me()
        // The final grounded tick can still contain a valid steering pulse.
        // Use its resolved heading rather than the previous frame's wing.
        if(underCanopy&&pilot.alive&&pilot.motion!=='chute'&&!pilot.wing)
          controls.landWing(pilot.yaw-input.yaw)
        controls.followWing(pilot)
      }
    }
  }
  if(online&&net.state){
    const movement=controls.movement(inputMode)
    sandbox?.addLift(movement)
    state=net.sample(carry,now,movement)!
  }
  sandbox?.sync(view==='sandbox')
  const self=me()
  if(!self){leave();return}
  if(online)controls.followWing(self)
  const displayed=online?state:frames.sample(state,carry,playerId)
  const viewer=gallery??displayed.players.find(a=>a.id===self.id)!
  if(!sandbox&&!observing&&!self.alive&&state.config.mode==='br'){
    observing=true
    panel('spectating')
    hide()
  }
  const target=observer.follow(displayed,viewer)
  const p=controls.prefs
  if(target===viewer)controls.follow(self.motion==='drive'?displayed.cars.find(c=>c.id===self.car):undefined,dt,self.seat)
  if(!flightLookAvailable(self.motion)||!self.alive||observing)controls.touchFreeLook=false
  if(!controls.on('free')){
    controls.offsetX=returnLookYaw(controls.offsetX,dt)
    controls.offsetY*=Math.exp(-dt*16)
  }
  const renderDt=matchFrames.sample(now,p.frameLimit)
  if(renderDt!==undefined){
    const scale=resolution.sample(renderDt,p.frameLimit,p.values.scale/100,p.adaptiveResolution,inGame()&&!document.hidden)
    const observed=botView.sample(target,observing&&target!==viewer,renderDt)
    renderer.render(displayed,target,{
      sandbox:!!sandbox,
      drillTarget:indoor?.target(state.time)??drill?.target(state.time),
      fpp:controls.fpp,yaw:target===viewer?controls.yaw+controls.offsetX:observed.yaw,
      pitch:target===viewer?controls.pitch+controls.offsetY:observed.pitch,
      cameraSide:p.cameraSide,aerialLookPitch:target===viewer?controls.offsetY:0,
      aerialTurn:target===viewer&&self.motion==='chute'?self.wing?.turn:undefined,
      zoom:target.zoom,fov:controls.fpp?p.values.fpp:p.values.tpp,quality:p.quality,shadows:p.shadows!=='off',shadowLevel:p.shadows,
      distance:p.values.distance,scale,post:p.post,aa:p.aa
    },paused?0:renderDt)
    const transport=net.hosted?.mode
    const path=net.hosted?.role==='guest'&&(transport==='direct'||transport==='relay')?
      ' · '+(transport==='direct'?'P2P':t('Relay')):''
    const latency=!online?'Local match':!net.connected?'Reconnecting':(net.ping||'--')+' ms'+path
    hud(displayed,target,viewer,latency,v=>renderer!.project(v),renderer.bearing,renderer.focalLength,now,renderer.coverDot,sandbox?{flying:sandbox.flying}:undefined)
    if(drill)drillHud(drill,state.time)
    if(indoor)indoorHud(indoor)
    spectatorBar(displayed,viewer,target)
  }
  sound.update(state,target,profile.muted||paused||view==='result'?0:p.values.volume/100,renderer.bearing,p.values.effectsVolume/100,p.values.ambientVolume/100)
  if(view==='inventory')refreshInventory(state,self)
  if(view==='watchPack'&&state.phase!=='over'&&!watchPack(displayed,viewer,target))resume()
  if(el('standings')&&now-lastBoard>250){
    liveScores(state,self)
    lastBoard=now
  }
  if(state.phase==='over'){finish(state,self);return}
  if(!sandbox&&!reported&&canReport(state,self))finish(state,self)
  animation=requestAnimationFrame(frame)
}
function refreshInventory(s:State,p:Player){
  // A pointer-down precedes dragstart and can span several frames while moving.
  if(document.querySelector('.inventory.dragging, .inventory .item:active, .inventory [data-portable]:active'))return
  const car=accessibleTrunk(s,p)
  const local=p.car?[]:nearby(s,p)
  const split=el('splitStack')
  if(split){
    // A source may be folded, go out of reach or be looted by a teammate.
    const {loot,item,count,trunk}=split.dataset
    const rows=trunk?car?.trunk:local
    const current=trunk&&car?.id!==trunk?undefined:loot?rows?.find(l=>l.id===loot)?.count:p.bag[item!]
    if(!split.closest('details:not([open])')&&current===Number(count))return
    split.remove()
  }
  // A network snapshot replaces the player/vehicle captured by inventory().
  // Refresh only when availability changes, not on every speed or fuel update.
  const service=p.bag.gasCan&&refuelTarget(s,p)?.id
  const version=JSON.stringify([p.bag,p.slots,p.slot,p.throwable,p.loadout,p.car,car?.id,car?.kind,car?.trunk,(car||p.bag.gasCan)&&!!p.task,service,foldableBike(s,p)?.id,local,p.pack,p.helmet,p.armor])
  if(version===inventoryVersion&&el('backpack'))return
  inventoryVersion=version
  inventory(s,p,()=>state??s)
}
net.onError=message=>{
  if(!state&&!net.room)sound.stop()
  toast(message)
}
function browse(code=''){
  setView('rooms')
  rooms(net.rooms,code)
  net.list()
}
function openHosted(code?:string){
  net.unlist()
  setView('hostedPending')
  peerConnecting(!code)
  if(code)net.joinHosted(profile.name,code,deploymentKit())
  else net.host(profile.name,{...matchConfig(),bots:profile.bots},deploymentKit())
}
function returnExterior(preserveRoom=false){
  exteriorLoading?.abort()
  exteriorLoading=undefined
  const dispose=disposeExterior
  disposeExterior=undefined
  try{dispose?.()}finally{
    el('home').hidden=false
    // A late server notification is processed by onChange below. Don't use
    // the normal lobby exit path here: it would send a redundant leave.
    if(preserveRoom){hide();setView('home');mapTitle()}
    else{resume();document.querySelector<HTMLElement>('[data-do=exterior]')?.focus({preventScroll:true})}
  }
}
function chooseExterior(){
  if(state||net.room||net.hosted||net.state||view==='exterior'||view==='exteriorLoading')return
  panel('exteriorPicker')
  modal('Full-size exploration',`<p>${t('Local preview: terrain, roads and bridges. Not a match.')}</p>
    <div class="extPicker">
      <button type="button" data-do="exteriorMap:br" data-map="br">${t('Erangel')} <small>8 × 8 km</small></button>
      <button type="button" data-do="exteriorMap:sanhok" data-map="sanhok">${t('Sanhok')} <small>4 × 4 km</small></button>
    </div>`)
  el('overlay').querySelector<HTMLElement>('[data-map]')?.focus({preventScroll:true})
}
const loadingExterior=()=>view==='exteriorLoading'
async function enterExterior(map:'br'|'sanhok'){
  if(view!=='exteriorPicker'||state||net.room||net.hosted||net.state)return
  const ticket=exteriorLoading=new AbortController()
  panel('exteriorLoading')
  modal('Full-size exploration',`<p role="status">${t('Loading terrain…')}</p>`)
  el('overlay').querySelector<HTMLElement>('[data-do=close]')?.focus({preventScroll:true})
  try {
    const [{launchExterior},{prepareExterior}]=await Promise.all([
      import('./exteriorExplorer.js'),import('./exteriorPrepare.js'),
    ])
    if(ticket.signal.aborted)return
    await prepareExterior(map,ticket.signal)
    // Give the loading UI a frame before the first terrain bake when a
    // browser must fall back to doing it on the main thread.
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
    if(ticket.signal.aborted||exteriorLoading!==ticket||!loadingExterior()||state||net.room||net.hosted||net.state)return
    disposeExterior=launchExterior(map,returnExterior)
    exteriorLoading=undefined
    el('home').hidden=true
    hide()
    setView('exterior')
  }catch(error){
    if(ticket.signal.aborted)return
    console.error(error)
    returnExterior()
    toast('Map preview unavailable')
  }
}
function invitation(){
  const code=peerInviteCode(location.hash)||inviteCode(location.hash)
  if(!code||state||net.room||net.hosted)return
  if(view==='exterior'||view==='exteriorLoading')returnExterior()
  history.replaceState(null,'',location.pathname+location.search)
  browse(code)
}
net.onLatency=()=>{
  profile.connected=net.connected
  profile.ping=net.ping
  connection()
}
net.onChange=()=>{
  net.onLatency()
  if(state){
    if(online&&!net.room&&!net.state)leave()
    return
  }
  if((net.state||net.room)&&(view==='exterior'||view==='exteriorLoading'))returnExterior(true)
  if(net.state){start(net.state,net.id);return}
  if(net.room){
    setView('party')
    party(net.room,net.id,net.hosted)
  }else if(view==='rooms')listings(net.rooms)
  else if(view==='party')resume()
  else if(view==='hostedPending'&&!net.hosted)browse()
}
document.addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest<HTMLElement>('[data-do]')
  if(!b)return
  const [act,arg,n]=b.dataset.do!.split(':')
  switch(act){
    case 'audio':profile.muted=!profile.muted;lobby();break
    case 'fullscreen':void toggleFullscreen();break
    case 'play':case 'close':if(view==='exteriorLoading'||view==='exterior')returnExterior();else resume();break
    case 'exterior':chooseExterior();break
    case 'exteriorMap':if(arg==='br'||arg==='sanhok')void enterExterior(arg);break
    case 'leave':leave();break
    case 'settings':panel('settings');settingsAction(act,arg,n,b);break
    case 'name':editProfile();break
    case 'mode':config.mode=arg as Config['mode'];lobby();break
    case 'deploy':
      sound.start()
      if(profile.online)net.quick(profile.name,matchConfig(),deploymentKit())
      else start(createGame(matchConfig(),[localPlayer()]),'local')
      break
    case 'options':case 'create':case 'createHosted':
      creating=act!=='options';creatingHosted=act==='createHosted'
      if(creatingHosted&&config.mode==='training'){config.mode='br';lobby()}
      options(creating,creatingHosted);break
    case 'quickMap':case 'quickSize':case 'brMap':case 'size':pickDrop(act,arg);break
    case 'game':case 'privacy':case 'bots':case 'level':case 'online':case 'arena':
      if(act==='game')config.mode=arg as Config['mode']
      if(act==='arena')config.arena=arg as Config['arena']
      if(act==='privacy')profile.private=arg==='true'
      if(act==='bots')profile.bots=arg==='true'
      if(act==='level')config.difficulty=arg as Config['difficulty']
      if(act==='online')profile.online=arg==='true'
      lobby();options(creating,creatingHosted);break
    case 'armory':armory();break
    case 'testSetup':
      if(state)break
      sound.start()
      start(createGame({...matchConfig('training'),bots:true},[localPlayer()]),'local')
      if(arg)controls.commands.push({op:'practice',id:arg})
      break
    case 'sandbox':case 'sandboxRoom':
      if(!state&&!net.room&&!net.hosted)
        sandboxMaps(controls.prefs.bind.trainingHelper.keys.find(Boolean),touchMode(),act==='sandboxRoom')
      break
    case 'sandboxMap':{
      if(state||net.room||net.hosted||net.state||!b.closest('.sandboxMaps')||(arg!=='br'&&arg!=='sanhok'))break
      const launch:Config={...matchConfig('br'),brMap:arg,bots:false,teamSize:4}
      if(view==='rooms')net.unlist()
      if(el('sandboxLaunch').dataset.mode==='online')net.create(profile.name,launch,true,true)
      else{
        sound.start()
        start(createSandboxGame(launch,localPlayer()),'local')
      }
      break
    }
    case 'sandboxPanel':openSandbox();break
    case 'trainingHelper':openTrainingHelper();break
    case 'bench':rangeBench();break
    case 'kit':
      profile.kit.primary=arg
      if(!saveStartingKit(profile.kit))toast('Save failed')
      if(net.room){
        if(net.room.members.find(m=>m.id===net.id)?.ready)net.ready(true,deploymentKit())
        party(net.room,net.id,net.hosted)
      }
      else options(creating,creatingHosted)
      break
    case 'career':career(profile.name);break
    case 'result':if(state&&canReport(state,me()))report(state,me(),arg==='board');break
    case 'watchPack':controls.ui('inventory');break
    case 'next':case 'previous':controls.ui(act);break
    case 'spectate':resume();break
    case 'again':{
      if(!state||online||sandbox)break
      const replay={...state.config,seed:Math.floor(Math.random()*1e8)}
      leave()
      sound.start()
      start(createGame(replay,[localPlayer()]),'local')
      break
    }
    case 'rooms':browse();break
    case 'duel':
      if(!state&&!net.room&&!net.hosted)
        net.create(profile.name,{...matchConfig('ffa'),arena:'duel',bots:false},true)
      break
    case 'refresh':net.list();break
    case 'createHostedNow':openHosted();break
    case 'createNow':net.create(profile.name,{...matchConfig(),bots:profile.bots},profile.private);break
    case 'join':{
      const raw=arg||el<HTMLInputElement>('code').value
      const peer=peerInviteCode(raw)
      if(peer){openHosted(peer);break}
      const code=inviteCode(raw)
      if(!code){toast('Invalid room code');el<HTMLInputElement>('code').focus();break}
      // Gallery seats have no Ready button to unlock browser audio.
      sound.start()
      net.join(profile.name,code)
      break
    }
    case 'copy':case 'invite':if(net.room)void copyInvite(net.room,act==='invite',net.hosted);break
    case 'manage':case 'remove':case 'promote':case 'cancelMember':
      if(net.room){
        management(act,arg)
        party(net.room,net.id,net.hosted)
      }
      break
    case 'confirmMember':
      if(net.room&&(arg==='remove'||arg==='promote'&&!net.hosted)){
        management('cancelMember','')
        net.member(arg,n)
        party(net.room,net.id,net.hosted)
      }
      break
    case 'visibility':if(!net.hosted)net.visibility(arg==='true');break
    case 'roster':if(net.room)net.roster(arg==='true',net.room.config.difficulty);break
    case 'difficulty':if(net.room)net.roster(net.room.config.bots,arg as Config['difficulty']);break
    case 'team':net.team(+arg);break
    case 'ready':sound.start();net.ready(!net.room?.members.find(m=>m.id===net.id)?.ready,deploymentKit());break
    case 'scores':controls.ui('scores');break
    case 'loadout':
      controls.commands.push({op:'loadout',id:tdmKit(arg)})
      toast('Next loadout selected')
      if(view==='pause')resume()
      break
    default:settingsAction(act,arg,n,b)
  }
})
controls.ui=k=>{
  if(!state)return
  if(view==='result'){
    if(k==='scores')report(state,me(),!el('standings'))
    if(k==='pause')leave()
    return
  }
  if(view==='loading'){if(k==='pause')leave();return}
  if(k==='expandMap'){
    if(playing()&&controls.prefs.showMap&&!resetTouch){
      const enlarged=el('hud').classList.toggle('expandedMini')
      const mini=el<HTMLCanvasElement>('mini')
      mini.width=mini.height=enlarged?512:300
    }
    return
  }
  if(k==='mute'){profile.muted=!profile.muted;toast(t(profile.muted?'Mute':'Unmute'));return}
  if(k==='trainingHelper'){if(sandbox)openSandbox();else openTrainingHelper();return}
  if(k==='bench'){rangeBench();return}
  if(k==='next'||k==='previous'){
    if(view==='spectating'||view==='watchPack'){
      const target=observer.follow(state,me(),k==='next'?1:-1)
      if(view==='watchPack'&&!watchPack(state,me(),target))resume()
    }
    return
  }
  if(observing&&k==='inventory'){
    if(view==='watchPack')resume()
    else if(view==='spectating'&&watchPack(state,me(),observer.follow(state,me())))panel('watchPack')
    return
  }
  if(view===k||k==='pause'&&!playing()&&view!=='spectating'){resume();return}
  if(k==='pause'){pause();return}
  panel(k)
  if(k==='scores')scores(state,me())
  if(k==='map')openTactical(state,me())
  if(k==='inventory')refreshInventory(state,me())
}
function route(e:Event,code:string,down:boolean){
  if(view==='exterior')return
  if(view==='exteriorLoading'){if(down&&code==='Escape'){e.preventDefault();returnExterior()}return}
  const modified=e instanceof KeyboardEvent||e instanceof MouseEvent?chord(code,e.ctrlKey,e.altKey,e.shiftKey):code
  if(view==='settings'&&!(e instanceof MouseEvent&&e.target instanceof Element&&e.target.closest('[data-unbind]'))&&capture(code,modified,down)){e.preventDefault();return}
  if(!state){
    if(down&&code==='Escape'&&!el('overlay').hidden)resume()
    return
  }
  if(view==='sandbox'){
    if(!(e instanceof KeyboardEvent)||e.isComposing)return
    // Search text (including remapped movement keys) belongs to the input.
    const close=code==='Escape'||(!(e.target instanceof HTMLInputElement)||code==='Comma')&&
      (controls.prefs.bind.trainingHelper.keys.includes(code)||controls.prefs.bind.pause.keys.includes(code))
    if(close&&down){e.preventDefault();resume()}
    return
  }
  if(playing()&&sandbox&&e instanceof KeyboardEvent&&!controls.prefs.bind.trainingHelper.keys.includes(code)&&sandbox.key(code,down)){
    e.preventDefault()
    return
  }
  // A remapped pointer button must not dismiss the helper while editing a slot.
  if(view==='trainingHelper'){
    if(!(e instanceof KeyboardEvent))return
    if(code==='Escape'){if(down)resume();e.preventDefault();return}
    if(!controls.prefs.bind.trainingHelper.keys.includes(code)&&!controls.prefs.bind.pause.keys.includes(code))return
    e.preventDefault()
    controls.route(code,down,performance.now(),modified)
    return
  }
  if(playing()&&code==='Enter'&&down&&modified===code&&retryLanding(state,me())){
    e.preventDefault()
    return
  }
  // A spectator's pack is a viewer, never the interactive inventory mode.
  if(view==='watchPack'){
    const key=code==='Escape'?'pause':(['inventory','pause','next','previous'] as const).find(k=>controls.prefs.bind[k].keys.includes(code))
    if(key){
      if(e.cancelable)e.preventDefault()
      if(down)controls.ui(key)
    }
    return
  }
  // The overlay owns all pointer gestures, including user-remapped mouse buttons.
  if(view==='map'&&!(e instanceof KeyboardEvent))return
  const mapKey=view==='map'&&!observing&&controls.mapKey(code)
  const allowed=view==='settings'?['pause'] as const:view==='spectating'?['pause','map','inventory','scores','next','previous','pov'] as const:['pause','map','inventory','scores'] as const
  const rangeShortcut=state.config.mode==='training'&&['inventory','bench','pause'].includes(view)&&
    (controls.prefs.bind.bench.keys.includes(code)||e instanceof KeyboardEvent&&controls.prefs.bind.trainingHelper.keys.includes(code))
  const inventoryKey=view==='inventory'&&e instanceof KeyboardEvent
  if(inventoryKey&&controls.prefs.bind.interact.keys.includes(code)){
    e.preventDefault()
    // A closed group should never donate an invisible item. Respect the split dialog.
    const row=down&&!document.getElementById('splitStack')&&document.querySelector<HTMLElement>('#nearby details[open] [data-loot]')
    if(row&&row.dataset.loot)controls.commands.push({op:'take',id:row.dataset.loot,pickup:'key',trunk:row.dataset.trunk})
    return
  }
  if(!playing()&&!mapKey&&!rangeShortcut&&!(inventoryKey&&controls.inventoryKey(code))&&!allowed.some(k=>controls.prefs.bind[k].keys.includes(code)))return
  if(e.cancelable)e.preventDefault()
  controls.route(code,down,performance.now(),modified,mapKey)
}
window.addEventListener('keydown',e=>{if(!e.repeat)route(e,e.code,true);else if(state&&view!=='sandbox')e.preventDefault()})
window.addEventListener('keyup',e=>route(e,e.code,false))
function sideButton(e:MouseEvent){
  if(inGame()&&(e.button===1||e.button===3||e.button===4)&&e.cancelable)e.preventDefault()
}
function mouseButton(e:MouseEvent){
  sideButton(e)
  const down=e.type==='mousedown'
  if(down&&inGame()&&e.target instanceof Element&&e.target.closest('#hud button'))return
  if(down&&playing()){lock();sound.start()}
  route(e,'Mouse'+e.button,down)
}
window.addEventListener('mousedown',mouseButton)
window.addEventListener('mouseup',mouseButton)
window.addEventListener('auxclick',sideButton)
window.addEventListener('contextmenu',e=>{if(inGame()||view==='map'||view==='settings')e.preventDefault()},{capture:true})
window.addEventListener('touchmove',e=>{
  if(inGame()&&e.cancelable)e.preventDefault()
},{passive:false})
window.addEventListener('wheel',e=>{
  if(inGame()&&e.cancelable)e.preventDefault()
  if(!e.deltaY||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||e.ctrlKey)return
  const code=e.deltaY<0?'WheelUp':'WheelDown'
  route(e,code,true)
  route(e,code,false)
},{passive:false})
let cursorX=0,cursorY=0
window.addEventListener('mousemove',e=>{
  if(!document.pointerLockElement){
    cursorX=e.clientX
    cursorY=e.clientY
  }else if(document.pointerLockElement===arena&&Math.abs(e.movementX)+Math.abs(e.movementY)>24){
    // Chromium can send the warp to (0,0) both on relock and on a pending
    // mouseup. Match that exact delta rather than dropping a real first look.
    if(e.movementX===-cursorX&&e.movementY===-cursorY||
       e.movementX===-e.clientX&&e.movementY===-e.clientY)return
  }
  if(state&&playing()&&(document.pointerLockElement===arena||e.buttons||controls.wheel))
    controls.look(e.movementX,e.movementY,me().zoom)
})
function clearInput(){
  resetTouch?.()
  sandbox?.clear()
  controls.clear()
}
window.addEventListener('blur',clearInput)
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()})
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===arena&&view==='map')document.exitPointerLock?.()
  else if(!document.pointerLockElement&&playing())pause()
})
if(import.meta.env.DEV)Object.defineProperty(window,'rift',{get:()=>({state,me:state&&me(),net,controls,view})})
setLanguage(preferredLanguage(localStorage.getItem('riftfall.language'),navigator.language))
document.addEventListener('change',e=>{
  const field=e.target
  if(!(field instanceof HTMLSelectElement)||!field.hasAttribute('data-language'))return
  setLanguage(field.value==='zh-CN'?'zh-CN':'en')
  el('toast').textContent=''
  lobby()
  if(state)mapTitle(state.config)
  syncFullscreen()
  if(view==='settings')settings()
  if(state){
    for(const button of document.querySelectorAll<HTMLElement>('[data-touch]')){
      const key=button.dataset.touch as keyof typeof controls.prefs.bind
      button.setAttribute('aria-label',t(controls.prefs.bind[key].label))
    }
    sandbox?.translate()
    el('observer').dataset.watch=''
  }
})
lobby()
startPilot(el('pilot'))
if(navigator.onLine)net.connect()
window.addEventListener('online',()=>net.connect())
window.addEventListener('hashchange',invitation)
invitation()
if(import.meta.env.PROD&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('/offline.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{
    profile.offlineReady=true
    connection()
  }).catch(error=>console.warn('Offline install unavailable',error))
}
