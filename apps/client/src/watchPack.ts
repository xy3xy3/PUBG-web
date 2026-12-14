import {capacity,items,weight,type Player,type State} from '@rift/game'
import {language,t} from './i18n.js'
import {itemArt} from './itemArt.js'
import {canWatchPack} from './standings.js'
import {el,esc,modal} from './ui.js'

// This view consumes only carried items. Do not construct the normal inventory
// (which looks up nearby loot, registers drag handlers and queues commands).
function row(id:string,count='',detail='',active=false){
  return `<li${active?' class="held"':''}>${itemArt(id)}
    <span>${t(items[id].name)}${detail?`<small>${detail}</small>`:''}</span><b>${count}</b></li>`
}

export function packContents(p:Player){
  const pack=Object.entries(p.bag).filter(([,n])=>n>0).map(([id,n])=>row(id,'× '+n))
  const equipped=p.slots.flatMap((w,i)=>{
    if(!i||!w)return []
    return [row(w.id,w.uses===undefined?'':w.uses+'/3',w.mods.map(id=>t(items[id].name)).join(' · '),p.slot===i)]
  })
  for(const id of ['helmet'+p.helmet.level,'armor'+p.armor.level,'pack'+p.pack]){
    if(items[id])equipped.push(row(id))
  }
  const empty=`<p>${t('Empty')}</p>`
  return `<section id="watchContents"><h3>${t('Pack')} <span>${Math.ceil(weight(p))} / ${capacity(p)}</span></h3>
    ${pack.length?`<ul>${pack.join('')}</ul>`:empty}</section>
    <section id="watchEquipped"><h3>${t('Equipped')}</h3>${equipped.length?`<ul>${equipped.join('')}</ul>`:empty}</section>`
}

export function watchPack(s:State,viewer:Player,p:Player){
  if(!canWatchPack(s,viewer,p))return false
  const current=el('watchPack')
  const version=JSON.stringify([language,p.id,p.name,p.bag,p.slots.map(w=>w&&[w.id,w.mods,w.uses]),p.slot,p.helmet.level,p.armor.level,p.pack])
  if(current?.dataset.version===version)return true
  const same=current?.dataset.player===p.id
  const scroll=same?[el('watchContents').scrollTop,el('watchEquipped').scrollTop]:[0,0]
  modal('Inventory',`<div id="watchPack">${packContents(p)}</div>`,true,
    `<div class="watchOwner"><bdi>${esc(p.name)}</bdi> <small>${t('Read only')}</small></div>`)
  const panel=el('watchPack')
  panel.dataset.player=p.id
  panel.dataset.version=version
  el('watchContents').scrollTop=scroll[0]
  el('watchEquipped').scrollTop=scroll[1]
  return true
}
