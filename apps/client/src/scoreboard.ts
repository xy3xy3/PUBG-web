import {arenaRanks,isArena,isDuel,duelObserver,pointsToWin,mapId,mapNames,SCORE_LIMIT,type State,type Player} from '@rift/game'
import {el,esc,icon,modes,modal,tool} from './ui.js'
import {t} from './i18n.js'
import {duration,result,record,spectators,canWatchPack} from './standings.js'
import './scoreboard.css'

function stats(p:Player){
  return `<div class="reportStats">${[['Eliminations',p.kills],['Damage',Math.round(p.damage)],['Revives',p.revives],['Deaths',p.deaths]].map(([k,v])=>
    `<div><strong>${v}</strong><span>${t(String(k))}</span></div>`).join('')}</div>`
}

function rivals(s:State,p:Player){
  if(isDuel(s.config)){
    const [a,b]=s.players
    return `<div class="teamScore"><span>${esc(a.name)} <strong>${a.kills}</strong></span>
      <small>${s.phase==='over'?t('Final'):duration(s.remaining)+' / '+t('First to {0}',pointsToWin(s.config))}</small>
      <span><strong>${b.kills}</strong> ${esc(b.name)}</span></div>`
  }
  const us=p.team
  if(s.config.mode==='ffa')return `<div class="teamScore"><span>${t('You')} <strong>${p.kills}</strong></span>
    <small>${s.phase==='over'?t('Final'):duration(s.remaining)+' / '+t('First to {0}',SCORE_LIMIT)}</small>
    <span><strong>${arenaRanks(s)[0].kills}</strong> ${t('Top score')}</span></div>`
  return `<div class="teamScore"><span>${t('Allies')} <strong>${s.scores[us]}</strong></span>
    <small>${s.phase==='over'?t('Final'):duration(s.remaining)+' / '+t('First to {0}',SCORE_LIMIT)}</small>
    <span><strong>${s.scores[1-us]}</strong> ${t('Rivals')}</span></div>`
}

function rows(s:State,p:Player){
  const tdm=s.config.mode==='tdm'
  const players=s.config.mode==='ffa'?arenaRanks(s):s.players.slice().sort((a,b)=>{
    if(tdm&&a.team!==b.team)return a.team===p.team?-1:1
    return (a.placement??0)-(b.placement??0)||Number(b.alive)-Number(a.alive)||
      b.kills-a.kills||b.damage-a.damage||a.name.localeCompare(b.name)
  })
  return players.map((a,i)=>{
    const name=esc(a.name)
    const rank=s.config.mode==='ffa'?'#'+(i+1):s.phase==='over'&&a.placement?'#'+a.placement:''
    const title=a.down?'Down':a.alive?'Active':a.respawn>0?'Respawning':'Out'
    return `<tr class="${a.team===p.team?'ally':''} ${a.id===p.id?'self':''}">
      <td>${tdm?a.team===p.team?'A':'B':rank||a.team+1}</td>
      <td><b>${name}</b>${a.id===p.id?` <small>${t('You')}</small>`:''}</td><td>${t(title)}</td>
      <td>${a.kills}</td><td>${a.deaths}</td><td>${a.revives}</td><td>${Math.round(a.damage)}</td></tr>`
  }).join('')
}
export function liveScores(s:State,p:Player){
  if(!el('standings'))return
  const tdm=isArena(s.config.mode)
  const active=s.players.filter(v=>v.alive)
  el('boardScore').innerHTML=tdm?rivals(s,p):`<div class="boardStatus"><b>${active.length} ${t('alive')}</b><span>${new Set(active.map(a=>a.team)).size} ${t('teams')}</span><span>${duration(Math.max(0,s.time))}</span></div>`
  el('standings').innerHTML=rows(s,p)
}
function table(s:State){
  const placement=s.config.mode==='ffa'||s.config.mode==='br'&&s.phase==='over'
  return `<div id="boardScore"></div><div class="tableWrap"><table class="standings"><thead><tr><th>${t(placement?'Rank':'Team')}</th><th>${t('Callsign')}</th><th>${t('Status')}</th>
    <th>${t('K')}</th><th>${t('D')}</th><th>${t('Rev')}</th><th>${t('DMG')}</th></tr></thead><tbody id="standings"></tbody></table></div>`
}
export function scores(s:State,p:Player){
  modal('Scoreboard',`<div class="boardMeta">${modes[s.config.mode].title} &nbsp; / &nbsp; ${t(isDuel(s.config)?'Duel Hall':mapNames[mapId(s.config)])}</div>${table(s)}`,true)
  liveScores(s,p)
}
export function showResult(s:State,p:Player,online:boolean,board=false){
  if(duelObserver(s.config,p.team)){
    modal('Duel Hall',table(s)+`<button data-do="leave">${icon('LogOut')} ${t('Lobby')}</button>`,true)
    liveScores(s,p)
    return
  }
  const summary=result(s,p)
  const {outcome,seconds,placement,teams}=summary
  const title=outcome==='Defeat'&&placement&&s.config.mode==='br'?'Eliminated':outcome
  const killer=s.players.find(a=>a.id===p.eliminatedBy)
  const br=s.config.mode==='br'
  const matchStatus=s.phase!=='over'?'Team eliminated':s.endReason==='forfeit'?'Opponent forfeited':
    s.endReason==='time'?'Time expired':s.endReason==='score'?'Score limit reached':'Match complete'
  const actions=`<div class="reportActions">
    ${s.phase!=='over'?`<button class="primary" data-do="spectate">${icon('Eye')} ${t('Spectate')}</button>`:''}
    ${online?'':`<button data-do="again" class="${s.phase==='over'?'primary':''}">${icon('RotateCcw')} ${t('Play again')}</button>`}
    <button data-do="leave">${icon('LogOut')} ${t('Lobby')}</button></div>`
  const overlay=el('overlay')
  overlay.hidden=false
  overlay.innerHTML=`<section class="report" role="dialog" aria-label="${t('Match results')}">
    <div class="reportTop"><div class="eyebrow"><i></i> ${t(isDuel(s.config)?'Duel Hall':mapNames[summary.map])} <span>/</span> ${modes[s.config.mode].title}</div>
      <span>${t(matchStatus)}</span></div>
    <div class="reportBody">
      <div class="reportTabs"><button data-do="result:summary" aria-pressed="${!board}">${t('Summary')}</button>
      <button data-do="result:board" aria-pressed="${board}">${t('Scoreboard')}</button></div>
      ${board?table(s):`<div class="resultTitle ${outcome==='Victory'?'won':''}"><h2>${t(title)}</h2>
        ${placement?`<div class="rank">#${placement} <span>/ ${teams}</span></div>`:''}</div>
        ${br?'':rivals(s,p)}
        <div class="reportMeta">${t(br?'Survived':'Duration')} <b>${duration(seconds)}</b>${killer?' &nbsp; &middot; &nbsp; '+t('Eliminated by')+' <b>'+esc(killer.name)+'</b>':''}</div>
        ${stats(p)}`}
    </div>${actions}</section>`
  if(board)liveScores(s,p)
}

export function spectatorBar(s:State,p:Player,target:Player){
  const layer=el('observer')
  if(!layer)return
  if(target===p||p.alive||(s.config.mode!=='br'&&!isDuel(s.config))){
    layer.hidden=true
    return
  }
  const count=spectators(s,p).length
  layer.hidden=false
  const pack=canWatchPack(s,p,target)
  const key=target.id+':'+count+':'+(p.placement??0)+':'+Number(pack)
  if(layer.dataset.watch===key)return
  layer.dataset.watch=key
  layer.innerHTML=`
    ${count>1?tool('previous','ChevronRight','Previous player'):''}
    <div><small>${t(target.team===p.team?'Watching ally':'Spectating')}</small><b>${esc(target.name)}</b></div>
    ${count>1?tool('next','ChevronRight','Next player'):''}
    ${pack?tool('watchPack','Backpack','Inventory'):''}
    ${p.placement?tool('result:summary','Trophy','Match results'):tool('scores','Trophy','Scoreboard')}
    ${tool('leave','LogOut','Leave match')}`
}

export function career(name:string){
  const c=record(localStorage.getItem('career'))
  modal('Career',`<h3>${esc(name)}</h3>
    <div class="reportStats profileStats">${[['Matches',c.matches],['Victories',c.wins],['Eliminations',c.kills],['Revives',c.revives],['Damage',c.damage],['Deaths',c.deaths]].map(([k,v])=>`<div><strong>${v}</strong><span>${t(String(k))}</span></div>`).join('')}</div>
    <label>${t('Recent matches')}</label>${c.recent.length?`<div class="tableWrap"><table class="standings"><thead><tr><th>${t('Map')}</th><th>${t('Result')}</th><th>${t('Time')}</th><th>${t('K')}</th><th>${t('D')}</th><th>${t('Rev')}</th><th>${t('DMG')}</th></tr></thead><tbody>${c.recent.map(r=>`<tr class="${r.outcome==='Victory'?'ally':''}"><td>${t(mapNames[r.map])}</td><td>${t(r.outcome)}${r.placement?' #'+r.placement:''}</td><td>${duration(r.seconds)}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${r.revives}</td><td>${r.damage}</td></tr>`).join('')}</tbody></table></div>`:`<p>${t('No completed matches')}</p>`}`,true)
}
