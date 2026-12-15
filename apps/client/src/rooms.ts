import {HOSTED_SEATS,duelObserver,isArena,isDuel,mapId,mapNames,type Config,type Room} from '@rift/game'
import {esc,el,icon,modal,tool,modes,toast,choices} from './ui.js'
import {t} from './i18n.js'
import {kitPicker,mapTitle,profile} from './lobby.js'
import './rooms.css'

const size=(config:Config)=>config.mode==='tdm'?'5 vs 5':config.mode==='training'?'Practice':
  config.teamSize===4?'Squad':config.teamSize===2?'Duo':'Solo'
const fill=(config:Config)=>config.bots?t('AI: {0}',t(config.difficulty)):t('Players only')
export {inviteCode,peerInviteCode} from './roomInvite.js'

export type PeerRoomLabel={code:string;role:'host'|'guest';mode:'connecting'|'direct'|'relay'|'mixed'|'hosting'}
const peerLabels:Record<PeerRoomLabel['mode'],string>={
  connecting:'Connecting to browser host',direct:'WebRTC direct',relay:'Server relay',
  mixed:'Direct and relayed peers',hosting:'Hosting on this browser'
}
export function peerConnecting(host=false){
  modal('Browser-hosted room',`<p role="status">${t(host?'Starting browser host':'Connecting to browser host')}</p>
    <div class="row"><button data-do="close">${t('Cancel')}</button></div>`)
}

export async function copyInvite(room:Room,link:boolean,peer?:PeerRoomLabel|null){
  if(peer&&!peer.code)return
  const code=peer?.code||room.code
  const value=link?location.origin+location.pathname+(peer?'#peer=':'#join=')+code:code
  try{
    await navigator.clipboard.writeText(value)
    toast(link?'Invite link copied':'Room code copied')
  }catch{
    const field=el<HTMLInputElement>('inviteFallback')
    if(!field)return
    field.hidden=false
    field.value=value
    field.select()
  }
}

export function rooms(list:Room[],invite=''){
  modal(invite?'Room invitation':'Rooms',`
    <div class="directory">
      <div class="joinRow">
        <input id="code" autocomplete="off" spellcheck="false" placeholder="${t('Room code or link')}" aria-label="${t('Room code or link')}" value="${esc(invite)}">
        <button data-do="join">${icon('MoveRight',18)} ${t('Join')}</button>
        <button class="createRoom" data-do="create">${icon('Plus',18)} ${t('Create room')}</button>
      </div>
      <div class="peerRoomEntry">
        <button data-do="sandboxRoom">${icon('SlidersHorizontal',18)} ${t('Create sandbox room')}</button>
        <small>${t('Private server room for up to four players. Everyone can fly. Only the host can spawn or clear.')}</small>
      </div>
      <div class="peerRoomEntry">
        <button data-do="duel">${icon('Swords',18)} ${t('Private 1v1')}</button>
        <small>${t('Duel Hall · First two play, next two watch. First to 5 or 4 minutes.')}</small>
      </div>
      <div class="peerRoomEntry">
        <button data-do="createHosted">${icon('Link2',18)} ${t('Host a WebRTC room')}</button>
        <small>${t('Friends only. Trying a direct connection may reveal your IP to the other peer.')}</small>
      </div>
      <div class="roomFilter">
        <h3>${t('Public rooms')}</h3>
        <select id="filterMode" aria-label="${t('Game mode')}">
          <option value="">${t('All modes')}</option><option value="br">${t('Battle Royale')}</option><option value="tdm">${t('Team Deathmatch')}</option>
          <option value="ffa">${t('Free for All')}</option>
        </select>
        <select id="filterFill" aria-label="${t('Room roster')}">
          <option value="">${t('Any roster')}</option><option value="true">${t('AI fill')}</option><option value="false">${t('Players only')}</option>
        </select>
        ${tool('refresh','RefreshCw','Refresh rooms')}
      </div>
      <div id="rooms"></div>
    </div>`,true)
  const code=el<HTMLInputElement>('code')
  code.onkeydown=e=>{if(e.key==='Enter')document.querySelector<HTMLButtonElement>('[data-do="join"]')!.click()}
  const filter=()=>listings(current)
  el('filterMode').onchange=filter
  el('filterFill').onchange=filter
  listings(list)
}
let current:Room[]=[]
export function listings(list:Room[]){
  current=list
  const results=el('rooms')
  if(!results)return
  const mode=el<HTMLSelectElement>('filterMode').value
  const fillRule=el<HTMLSelectElement>('filterFill').value
  const visible=list.filter(r=>(!mode||mode===r.config.mode)&&(!fillRule||String(r.config.bots)===fillRule))
  results.innerHTML=!profile.connected?`<p>${icon('WifiOff')} ${t('Match server unavailable')}</p>`:
    visible.map(r=>{
      const m=mapId(r.config)
      const host=r.members.find(a=>a.id===r.host)
      return `<button class="roomListing" data-do="join:${r.code}">
        <img src="/lobby/${m}.jpg" alt="">
        <span>${t(mapNames[m])}<small>${modes[r.config.mode].title} / ${t(size(r.config))}</small></span>
        <span class="listingHost">${esc(host?.name??'')}<small>${r.code}</small></span>
        <span class="listingRules">${fill(r.config)}</span>
        <span class="listingCount">${icon('Users',16)} ${r.members.length}/${r.capacity}</span>${icon('ChevronRight',16)}
      </button>`
    }).join('')||`<p>${t(mode||fillRule?'No matching rooms':'No public rooms available')}</p>`
}

type Confirmation={type:'remove'|'promote';id:string}
let pending:Confirmation|undefined
let managing=false
let lastCode=''
export function clearRoomUI(){
  pending=undefined
  managing=false
  lastCode=''
}
export function management(cmd:'manage'|'remove'|'promote'|'cancelMember',id:string){
  if(cmd==='manage')managing=!managing
  pending=cmd==='remove'||cmd==='promote'?{type:cmd,id}:undefined
}
function teamPicker(room:Room,team:number){
  if(room.sandbox||room.config.teamSize===1)return ''
  const n=room.capacity/room.config.teamSize
  return `<label>${t('Team selection')}</label><div class="teamPick">${Array.from({length:n},(_,i)=>{
    const count=room.members.filter(m=>m.team===i).length
    return `<button data-do="team:${i}" aria-pressed="${team===i}" ${team===i||count>=room.config.teamSize?'disabled':''}
      title="${t('Team {0}, {1} of {2} seats taken',i+1,count,room.config.teamSize)}">
      ${i+1}<span>${Array.from({length:room.config.teamSize},(_,j)=>`<i class="${j<count?'filled':''}"></i>`).join('')}</span>
    </button>`
  }).join('')}</div>`
}
function members(room:Room,id:string,host:boolean,hosted:boolean){
  const team=room.members.find(m=>m.id===id)?.team
  const sorted=room.members.slice().sort((a,b)=>Number(b.team===team)-Number(a.team===team)||a.team-b.team)
  return sorted.map(m=>{
    const name=esc(m.name)
    const watching=duelObserver(room.config,m.team)
    const status=!m.connected?'Reconnecting':watching?'Spectating':m.ready?'Ready':'Waiting'
    return `<div class="member ${m.id===id?'self':''}">
      <span class="teamNo">${m.team+1}</span>
      <span class="callsign">${m.id===room.host&&room.managed?icon('Crown',16):''} ${name} ${m.id===id?`<small>${t('You')}</small>`:''}</span>
      <span class="memberStatus ${m.connected&&m.ready?'good':''}">${icon(!m.connected?'WifiOff':watching?'Eye':m.ready?'Check':'CircleDot',15)} ${t(status)}</span>
      ${host&&m.id!==id?`<div class="manageMember">
        ${m.connected&&!hosted?tool('promote:'+m.id,'Crown',t('Make {0} host',name)):''}
        ${tool('remove:'+m.id,'UserMinus',t('Remove {0}',name))}
      </div>`:''}
    </div>`
  }).join('')
}
export function party(room:Room,id:string,peer?:PeerRoomLabel|null){
  if(room.code!==lastCode){clearRoomUI();lastCode=room.code}
  const host=room.managed&&room.host===id
  if(!host){pending=undefined;managing=false}
  const subject=room.members.find(m=>m.id===pending?.id)
  const member=room.members.find(m=>m.id===id)
  if(!member)return
  const {config}=room, map=mapId(config)
  const duel=isDuel(config),watching=duelObserver(config,member.team)
  mapTitle(config)
  const entrants=room.members.filter(m=>!duelObserver(config,m.team))
  const connected=entrants.every(m=>m.connected)&&profile.connected
  const needTeams=!room.sandbox&&!config.bots&&config.mode!=='training'&&new Set(entrants.map(m=>m.team)).size<2
  const ready=entrants.filter(m=>m.connected&&m.ready).length
  const status=!connected?'Reconnecting':room.countdown!==null?t('Deploying in {0}s',room.countdown):
    needTeams?'Waiting for opponents':t('{0} / {1} ready',ready,entrants.length)
  const manage=host&&managing
  const scroll=el('memberList')?.scrollTop??0
  const teamScroll=document.querySelector('.teamPick')?.scrollTop??0
  const top=el('party')?.closest('section')?.scrollTop??0
  modal(room.sandbox?'Sandbox room':peer?'Browser-hosted room':room.managed?'Match lobby':'Matchmaking',`<div id="party">
    <div class="lobbyBar row">
      ${icon(room.private?'Lock':'Globe',18)} <b>${esc(peer?.code||room.code)}</b>
      ${!peer||peer.code?tool('copy','Copy','Copy room code')+tool('invite','Link2','Copy invite link'):''}
      <span class="spacer"></span><span class="rosterState">${t(status)}</span>
      ${host&&!room.sandbox?tool('manage','SlidersHorizontal',manage?'Hide room settings':'Room settings'):''}
    </div>
    <input id="inviteFallback" aria-label="${t('Room invitation')}" readonly hidden>
    <div class="roomLayout">
      <section class="roomLeft">
        <div class="matchArt" style="background-image:url('/lobby/${map}.jpg')">
          <div><span>${room.sandbox?t('Sandbox'):duel?t('Private 1v1'):modes[config.mode].title+' / '+t(size(config))}</span><h3>${t(duel?'Duel Hall':mapNames[map])}</h3></div>
        </div>
        <div class="roomFacts"><span>${icon(room.private?'Lock':'Globe',15)} ${t(room.private?'Private':'Public')}</span>
        <span>${icon(config.bots?'Bot':'Users',16)} ${room.sandbox?t('Shared team'):fill(config)}</span>
        ${peer?`<span data-peer-mode="${peer.mode}">${icon('Link2',16)} ${t(peerLabels[peer.mode])}</span>`:''}</div>
        ${peer?`<p class="peerNote">${t('The match ends if the host closes the page.')}</p>`:''}
        ${duel?`<p class="peerNote">${t('Duel Hall · First two play, next two watch. First to 5 or 4 minutes.')}</p>`:''}
        ${room.sandbox?`<p class="peerNote">${t('Private server room for up to four players. Everyone can fly. Only the host can spawn or clear.')}</p>`:''}
        ${manage&&!duel&&!room.sandbox?`
          ${peer?'':`<label>${t('Visibility')}</label>${choices('visibility',String(room.private),['false','true'],['Public','Private'])}`}
          <label>${t('Roster')}</label>${choices('roster',String(config.bots),['true','false'],['Fill with AI','Players only'])}
          ${config.bots?`<label>${t('Difficulty')}</label>${choices('difficulty',config.difficulty,['easy','normal','hard'])}`:''}`:
        teamPicker(room,member.team)+(isArena(config.mode)&&!watching?kitPicker():'')}
      </section>
      <section class="roomRight">
        <div class="squadLabel"><h3>${t('Roster')}</h3><span>${icon('Users',16)} ${t('Human players')} ${room.members.length} / ${peer?Math.min(HOSTED_SEATS,room.capacity):room.capacity}</span></div>
        <div id="memberList">${members(room,id,host,!!peer)}</div>
        ${config.bots&&room.capacity>room.members.length?`<div class="botCount">${icon('Bot',16)} ${t('{0} AI · {1} total',room.capacity-room.members.length,room.capacity)}</div>`:''}
        ${pending&&subject?`<div class="confirmMember">
          <p>${t(pending.type==='remove'?'Remove {0} from this room?':'Make {0} the room host?',esc(subject.name))}</p>
          <button data-do="cancelMember">${t('Cancel')}</button>
          <button data-do="confirmMember:${pending.type}:${subject.id}">${t('Confirm')}</button></div>`:''}
        <div class="partyActions">
        <button data-do="leave">${icon('LogOut',17)} ${t('Leave')}</button>
        ${watching?`<span>${icon('Eye')} ${t('Spectating')}</span>`:`<button class="primary" data-do="ready" ${!profile.connected?'disabled':''}>${t(member.ready?'Cancel ready':'Ready up')} ${icon(member.ready?'X':'Check')}</button>`}</div>
      </section>
    </div>
  </div>`,true)
  el('memberList').scrollTop=scroll
  const picker=document.querySelector('.teamPick')
  if(picker)picker.scrollTop=teamScroll
  el('party').closest('section')!.scrollTop=top
}
