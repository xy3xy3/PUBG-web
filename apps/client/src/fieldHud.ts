import {gearMax,guns,hasSidearm,items,rangeReserve,submerged,throwables,type Mode,type Player} from '@rift/game'
import {short,type Prefs} from './controls.js'
import {itemArt} from './itemArt.js'
import {esc,icon} from './ui.js'
import {t} from './i18n.js'

export function reserveLabel(p:Player,id:string,mode?:Mode){
  return rangeReserve(mode,p,id)?'∞':p.bag[guns[id].ammo]??0
}

const posture:Record<string,string>={
  stand:'M13 4a2 2 0 1 1 0 .1M12 9l-2 7 1 9m-1-9 6 8M6 14l6-5 3 5 6-1',
  crouch:'M15 7a2 2 0 1 1 0 .1M14 12l-6 6 10-1 2 8m-12-7 3 6H3m10-11 3 3 6-3',
  prone:'M20 16a2 2 0 1 1 0 .1M16 19l-5 3H2m9 0-6-4-4 2m15-1 3 4 5-4'
}

export function wornHud(p:Player,motion:string){
  const label=t(p.down?'Downed':motion)
  const figure=posture[p.down?'prone':motion]
  const pose=figure?'<svg viewBox="0 0 26 28" aria-hidden="true"><path stroke="currentColor" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="'+figure+'"/></svg>':''
  const gear=(['helmet','armor'] as const).map(key=>{
    const part=p[key],remaining=part.level?100*part.hp/gearMax(part.level):0
    return `<span class="gear">${icon(key==='helmet'?'HardHat':'Shield',17)} ${part.level}<i style="width:${remaining}%;background:${remaining<30?'#ff8364':'white'}"></i></span>`
  }).join('')
  return `<span class="posture">${pose}<span>${label}</span></span><span class="gear">${icon('Backpack',17)} ${p.pack}</span>${gear}`
}

// The touch surface has its own targets and counts. The parent delegates
// pointer events, so changing an empty slot never needs an event rebind.
export function touchSlots(p:Player,mode?:Mode){
  if(!p.alive||p.down||p.launched)return ''
  let slots:number[]=[]
  if(p.motion==='ground'||p.motion==='air')slots=[1,2,3,4]
  else if(p.motion==='drive'&&p.seat)slots=[1,2,3]
  else if(p.motion==='swim'&&!submerged(p)&&hasSidearm(p))slots=[3]
  return slots.map(slot=>{
    const w=p.slots[slot]
    if(!w)return ''
    const g=guns[w.id]
    const counts=w.uses?`<small>${w.uses}/3</small>`:g.mag?`<small><span>${w.ammo}</span>/${reserveLabel(p,w.id,mode)}</small>`:''
    return `<button type="button" data-slot="${slot}" aria-pressed="${p.slot===slot}" aria-label="${esc(t(g.name))}">${itemArt(w.id)}${counts}</button>`
  }).join('')
}

// Installed slots, not a duplicate list of weapon artwork. Tint only the HUD
// copies, keeping the full-colour inventory and player preferences untouched.
export function slotHud(p:Player,bind:Prefs['bind']){
  const row=(slot:1|2|3|4|5,body:string)=>{
    const code=bind[`slot${slot}`].keys.find(Boolean)
    return `<div data-slot="${slot}"${p.slot===slot?' class="current"':''}>${body}<span>${code?esc(short(code)):''}</span></div>`
  }
  const rows:string[]=[]
  const stock=throwables.filter(id=>p.bag[id]>0)
  if(stock.length)rows.push(row(5,stock.map(id=>
    `<small class="${id===p.throwable?'chosen':''}" title="${t(items[id].name)}">${itemArt(id)}${p.bag[id]}</small>`
  ).join('')))
  for(const slot of [4,3,2,1] as const){
    const w=p.slots[slot]
    if(w)rows.push(row(slot,itemArt(w.id)))
  }
  return rows.join('')
}

const levels=['near','mid','far']
export function bloomDial(mode:string){
  const ticks=levels.map((m,n)=>`<rect x="${n*12-16}" y="15" width="8" height="${m===mode?5:2}" rx="1" fill="${m===mode?'#82faff':'#d5dcfa'}"/>`)
  return `<svg aria-hidden="true" viewBox="-22 -22 44 44" style="position:absolute;left:-20px;top:-20px;width:44px;height:44px;filter:drop-shadow(0 1px 1px #06111e)">
    <circle r="9" stroke="#84faff" fill="none" stroke-width="1.6" stroke-dasharray="10 4.14" transform="rotate(13)"/>
    <circle r="2.5" fill="#e8ffff"/>${ticks.join('')}</svg>`
}
export function activeHud(p:Player,matchMode?:Mode){
  const w=p.slots[p.slot]
  if(p.slot===5)return `<span>${t(items[p.throwable].name)} · ${t(p.lowToss?'Low toss':'High toss')}</span><strong>${p.bag[p.throwable]||0}</strong>`
  if(!w)return t('Holstered')
  const g=guns[w.id]
  if(w.uses)return `<span>${t(g.name)}</span><span class="rounds"><strong>${w.uses}</strong> <i>/</i> 3</span>`
  if(w.tireHp)return `<span>${t(g.name)}</span><strong>${Math.ceil(w.tireHp)}</strong>`
  if(w.id==='orb'){
    const level=levels.indexOf(w.mode)
    return `<span class="fireMode"><span>${t(g.name)}</span>${t(['Near','Mid','Far'][level])} ${level+1}/3</span><strong>×1</strong>`
  }
  if(!g.mag)return t(g.name)
  const mode=t(w.mode)+(p.aim==='ads'?' '+p.zoom+'×':'')
  return `<span class="fireMode"><span>${t(g.name)}</span>${mode}</span><span class="rounds${w.ammo?'':' empty'}"><strong>${w.ammo}</strong> <i>/</i> ${reserveLabel(p,w.id,matchMode)}</span>`
}
