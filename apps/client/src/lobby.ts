import {esc, el, tool, icon, modes, modal, hide, toast, choices, languagePicker} from './ui.js'
import {t} from './i18n.js'
import {fullscreenTool} from './fullscreen.js'
import type {Appearance,BrMap,Config} from '@rift/game'
import {BR_CAPACITY,guns,isStarter,isArena,isDuel,mapId,mapNames} from '@rift/game'
import {inventoryCharacter} from './inventoryCharacter.js'
import {loadStartingKit} from './presets.js'
const islands:BrMap[]=['br','sanhok']
const parties=[{size:1,label:'Solo'},{size:2,label:'Duo'},{size:4,label:'Squad'}]
export const config:Config={mode:'br',brMap:'br',teamSize:1,bots:true,seed:1,difficulty:'normal'}
const kits=Object.keys(guns).filter(isStarter)
export const profile={
  ping:0,
  name:localStorage.getItem('callsign')||'Vanguard',
  appearance:(localStorage.getItem('riftfall.appearance')==='female'?'female':'male') as Appearance,
  kit:loadStartingKit(),
  online:false, connected:false, bots:true, private:false, muted:false, offlineReady:false
}
// Reuse the depth-masked inventory atlas, without a second renderer in the lobby.
function portrait(appearance:Appearance){
  const empty={level:0,hp:0}
  const actor={appearance,pack:0,armor:empty,helmet:empty}
  return `<span class="identityPortrait" aria-hidden="true">${inventoryCharacter(actor)}</span>`
}

export function editProfile(){
  const choice=(id:Appearance)=>`<label>
    <input type="radio" name="appearance" value="${id}" ${profile.appearance===id?'checked':''}>
    ${portrait(id)}<span>${t(id==='female'?'Female':'Male')}${icon('Check',18)}</span>
  </label>`
  modal('Player profile',`<form id="identityForm">
    <fieldset>
      <legend>${t('Appearance')}</legend>
      <div>${choice('male')}${choice('female')}</div>
    </fieldset>
    <label for="name">${t('Callsign')}</label>
    <input id="name" maxlength="16" autocomplete="off" value="${esc(profile.name)}">
    <button type="submit" class="primary">${t('Save')}${icon('Check',20)}</button>
  </form>`)
  el<HTMLFormElement>('identityForm').onsubmit=e=>{
    e.preventDefault()
    profile.name=el<HTMLInputElement>('name').value.trim()||'Vanguard'
    profile.appearance=new FormData(e.currentTarget as HTMLFormElement).get('appearance')==='female'?'female':'male'
    try{
      localStorage.setItem('callsign',profile.name)
      localStorage.setItem('riftfall.appearance',profile.appearance)
    }catch{toast('Save failed')}
    lobby()
    hide()
  }
}

export function kitPicker(){
  return `<label>${t('Primary I')}</label><div class="kitList">${kits.map(id=>
    `<button data-do="kit:${id}" aria-pressed="${id===profile.kit.primary}">${t(guns[id].name)}</button>`).join('')}</div>
    <label>${t('Primary II')} &middot; ${t(guns[profile.kit.secondary].name)}</label>`
}
export function mapTitle(current:Config=config){
  const title='Riftfall | '+t(isDuel(current)?'Duel Hall':mapNames[mapId(current)])
  if(document.title!==title)document.title=title
}
export function matchConfig(mode=config.mode):Config{
  const {brMap,arena,difficulty,teamSize}=config
  const base={mode,difficulty,seed:Math.floor(Math.random()*1e8),bots:!profile.online||profile.bots}
  if(mode==='br')return {...base,brMap,teamSize}
  return {...base,...(isArena(mode)?{arena}:{}),teamSize:mode==='tdm'?5:1}
}
function dropPicker(inline=false){
  const mapAction=inline?'quickMap':'brMap',sizeAction=inline?'quickSize':'size'
  return `<div class="dropPicker">
    <div role="group" aria-label="${t('Map')}" class="dropMaps">${islands.map(id=>
      `<button data-do="${mapAction}:${id}" aria-pressed="${id===config.brMap}" style="--photo:url('/lobby/${id}.jpg')">
        ${t(mapNames[id])}${icon('Check',16)}</button>`).join('')}</div>
    <div role="group" aria-label="${t('Team size')}" class="dropSizes">${parties.map(({size,label})=>
      `<button data-do="${sizeAction}:${size}" aria-pressed="${size===config.teamSize}"><span>${size}</span>${t(label)}</button>`).join('')}</div>
  </div>`
}
// Keep both pickers in sync without replacing the focused control or moving a scrolled room dialog.
export function pickDrop(action:'quickMap'|'brMap'|'quickSize'|'size',value:string){
  if(config.mode!=='br')return
  const mapChoice=action==='quickMap'||action==='brMap'
  if(mapChoice){
    const map=islands.find(id=>id===value)
    if(!map)return
    config.brMap=map
    el('dropMap').textContent=t(mapNames[map])
    mapTitle()
  }else{
    const party=parties.find(p=>String(p.size)===value)
    if(!party)return
    config.teamSize=party.size
    el('dropSize').textContent=t(party.label)
  }
  for(const button of document.querySelectorAll<HTMLButtonElement>(mapChoice?'.dropMaps button':'.dropSizes button'))
    button.setAttribute('aria-pressed',String(button.dataset.do?.split(':')[1]===value))
}
export function lobby(){
  const {mode}=config
  const p=profile
  const roster=mode==='br'&&(!p.online||p.bots)?' · '+t('{0} players',BR_CAPACITY):''
  const map=t(mapNames[mapId(config)])
  mapTitle()
  const size=mode==='br'?parties.find(p=>p.size===config.teamSize)?.label??'Solo':mode==='tdm'?'5 vs 5':mode==='ffa'?'10 players':'Practice'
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
      <button class="user" data-do="name" title="${t('Edit player profile')}" aria-label="${t('Edit player profile')} · ${esc(p.name)}"><span class="badge">${portrait(p.appearance)}</span><span>${esc(p.name)}</span>${icon('Pencil',13)}</button>
      ${tool('audio',p.muted?'VolumeX':'Volume2',p.muted?'Unmute':'Mute')}${fullscreenTool()}${tool('settings','Settings','Settings')}
    </header>
    <section class="deploy">
      <div class="eyebrow"><i></i>${t('Season 01')} <span>/</span> ${t('Cold Front')}</div>
      <h1>${modes[mode].title}</h1>
      <div class="details">${icon('MapPin',17)} ${isArena(mode)?`<button class="mapChoice" data-do="options" title="${t('Change arena')}">${map} ${icon('ChevronDown',16)}</button>`:`<span id="dropMap">${map}</span>`} <b></b> ${icon(mode==='training'?'Crosshair':'Users',18)}
        <span id="dropSize">${t(size)}</span> <b></b> ${icon(p.online?'Globe':'Bot',18)} ${t(!p.online?'Local AI':p.bots?'Online + AI':'Online')}${roster}</div>
      <div class="mode-list">${Object.entries(modes).map(([id,m])=>`<button data-do="mode:${id}" aria-pressed="${id===mode}" class="mode ${id}">${icon(m.icon,32)}<strong>${m.title}</strong></button>`).join('')}
        <button data-do="sandbox" class="mode sandboxEntry">${icon('SlidersHorizontal',32)}<strong>${t('Sandbox')}</strong></button>
        <button data-do="exterior" class="mode sandboxEntry">${icon('MapPin',32)}<strong>${t('Full-size exploration')}</strong></button>
      </div>
      ${mode==='br'?dropPicker(true):''}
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
    ${config.mode==='br'?`<label>${t('Map')} · ${t('Team size')}${!profile.online&&!create||profile.bots?' · '+t('{0} players',BR_CAPACITY):''}</label>${dropPicker()}`:''}
    ${isArena(config.mode)?`<label>${t('Arena')}</label>${choices('arena',config.arena??'switchyard',['switchyard','foundry'],[mapNames.tdm,mapNames.foundry])}${kitPicker()}`:''}
    ${profile.online||create?`<label>${t('Roster')}</label>${choices('bots',String(profile.bots),['true','false'],['Fill with AI','Players only'])}`:''}
    ${!profile.online&&!create||profile.bots?`<label>${t('AI difficulty')}</label>${choices('level',config.difficulty,['easy','normal','hard'],['Easy','Normal','Hard'])}`:''}
    <button class="primary" data-do="${hosted?'createHostedNow':create?'createNow':'close'}">${t(hosted?'Host a WebRTC room':create?'Create room':'Done')} ${icon('Check')}</button>`)
}
