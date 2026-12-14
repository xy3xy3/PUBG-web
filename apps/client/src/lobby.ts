import {esc, el, tool, icon, modes, modal, choices, languagePicker} from './ui.js'
import {t} from './i18n.js'
import {fullscreenTool} from './fullscreen.js'
import type {Config} from '@rift/game'
import {guns,isStarter,isArena,mapId,mapNames} from '@rift/game'
import {loadStartingKit} from './presets.js'
export const config:Config={mode:'br',teamSize:1,bots:true,seed:1,difficulty:'normal'}
const kits=Object.keys(guns).filter(isStarter)
export const profile={
  ping:0,
  name:localStorage.getItem('callsign')||'Vanguard',
  kit:loadStartingKit(),
  online:false, connected:false, bots:true, private:false, muted:false, offlineReady:false
}
export function kitPicker(){
  return `<label>${t('Primary I')}</label><div class="kitList">${kits.map(id=>
    `<button data-do="kit:${id}" aria-pressed="${id===profile.kit.primary}">${t(guns[id].name)}</button>`).join('')}</div>
    <label>${t('Primary II')} &middot; ${t(guns[profile.kit.secondary].name)}</label>`
}
export function matchConfig():Config{
  return {...config,seed:Math.floor(Math.random()*1e8),bots:!profile.online||profile.bots,teamSize:config.mode==='br'?config.teamSize:config.mode==='tdm'?5:1}
}
export function lobby(){
  const {mode}=config
  const p=profile
  const solo=['','Solo','Duo','','Squad'][config.teamSize]
  el('lobby').innerHTML=`
    <header>
      <div class="brand"><svg width="47" height="43" viewBox="0 0 48 42" aria-label="Riftfall">
        <path fill="currentColor" d="M0 37 21 1h10L10 37zm16 0 18-31 5 9-7 12 6 10H27l-1-2-1 2zM41 20l7 12v5h-5l-7-9z"/>
      </svg>Riftfall</div>
      <nav>
      <button class="selected" data-do="play">${t('Play')}</button>
      <button data-do="rooms">${t('Rooms')}</button>
      <button data-do="armory">${t('Armory')}</button>
      <button data-do="career">${t('Career')}</button>
      </nav>
      <div class="spacer"></div>
      <button class="user" data-do="name" title="${t('Edit callsign')}"><span class="badge">${icon('UserRound',19)}</span><span>${esc(p.name)}</span>${icon('Pencil',13)}</button>
      ${tool('audio',p.muted?'VolumeX':'Volume2',p.muted?'Unmute':'Mute')}${fullscreenTool()}${tool('settings','Settings','Settings')}
    </header>
    <section class="deploy">
      <div class="eyebrow"><i></i>${t('Season 01')} <span>/</span> ${t('Cold Front')}</div>
      <h1>${modes[mode].title}</h1>
      <div class="details">${icon('MapPin',17)} ${isArena(mode)?`<button class="mapChoice" data-do="options" title="${t('Change arena')}">${t(mapNames[mapId(config)])} ${icon('ChevronDown',16)}</button>`:t(mapNames[mapId(config)])} <b></b> ${icon(mode==='training'?'Crosshair':'Users',18)}
        ${t(mode==='br'?solo:mode==='tdm'?'5 vs 5':mode==='ffa'?'10 players':'Practice')} <b></b> ${icon(p.online?'Globe':'Bot',18)} ${t(!p.online?'Local AI':p.bots?'Online + AI':'Online')}</div>
      <div class="mode-list">${Object.entries(modes).map(([id,m])=>`<button data-do="mode:${id}" aria-pressed="${id===mode}" class="mode ${id}">${icon(m.icon,32)}<strong>${m.title}</strong></button>`).join('')}</div>
      <div class="launch"><button class="primary" data-do="deploy">${t(p.online?'Find match':'Deploy')} ${icon('ChevronsRight',30)}</button>
        <button class="options" data-do="options">${icon('SlidersHorizontal',18)} ${t('Match settings')}</button></div>
    </section>
    <footer><span id="server"></span><span class="spacer"></span>${languagePicker()}</footer>`
  connection()
}
export function connection(){
  el('server').innerHTML=profile.connected?`${icon('Signal',17)} ${t('Online')} ${profile.ping||'--'} ms`:`${icon('Gamepad2',17)} ${t('Offline')}`
  if(profile.offlineReady)el('server').insertAdjacentHTML('beforeend',` &nbsp; ${icon('Check',16)} ${t('Offline ready')}`)
}
export function options(create=false,hosted=false){
  modal(hosted?'Browser-hosted room':create?'Create room':'Match settings',`
    ${create?`<label>${t('Mode')}</label>${choices('game',config.mode,Object.keys(modes).filter(k=>!hosted||k!=='training'),Object.entries(modes).filter(([k])=>!hosted||k!=='training').map(([,m])=>m.title))}
    ${hosted?`<p class="peerNote">${t('Private room for up to four people. Direct peers may see each other’s IP addresses. Keep the host tab open.')}</p>`:
    `<label>${t('Visibility')}</label>${choices('privacy',String(profile.private),['false','true'],['Public','Private'])}`}`:
    `<label>${t('Connection')}</label>${choices('online',String(profile.online),['false','true'],['Local match','Online matchmaking'])}`}
    ${config.mode==='br'?`<label>${t('Team size')}</label>${choices('size',String(config.teamSize),['1','2','4'],['Solo','Duo','Squad'])}`:''}
    ${isArena(config.mode)?`<label>${t('Arena')}</label>${choices('arena',config.arena??'switchyard',['switchyard','foundry'],[mapNames.tdm,mapNames.foundry])}${kitPicker()}`:''}
    ${profile.online||create?`<label>${t('Roster')}</label>${choices('bots',String(profile.bots),['true','false'],['Fill with AI','Players only'])}`:''}
    ${!profile.online&&!create||profile.bots?`<label>${t('AI difficulty')}</label>${choices('level',config.difficulty,['easy','normal','hard'],['Easy','Normal','Hard'])}`:''}
    <button class="primary" data-do="${hosted?'createHostedNow':create?'createNow':'close'}">${t(hosted?'Host a WebRTC room':create?'Create room':'Done')} ${icon('Check')}</button>`)
}
