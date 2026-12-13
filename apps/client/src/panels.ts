import {attachmentFor,attachmentTarget,capacity,gearMax,weight,nearby,items,guns,fits,isArena,type Player,type State,type Command} from '@rift/game'
import {modal,icon,el,tool,toast} from './ui.js'
import {t} from './i18n.js'
import {controls} from './settings.js'
import {itemArt} from './itemArt.js'

export function inventory(s:State,p:Player){
  const sections=['nearby','backpack','equipped']
  const old=sections.map(id=>el(id)?.scrollTop||0)
  const local=nearby(s,p)
  const training=s.config.mode==='training'
  const all:Command[]=[]
  function entry(key:string,n:number,cmd:Command,hp?:number){
    const def=items[key]
    const i=all.push(cmd)-1
    const level=def.kind==='gear'?Number(key.at(-1)):0
    const wear=level&&!key.startsWith('pack')?Math.ceil(100*(hp??gearMax(level))/gearMax(level)):null
    const info=wear===null?(def.weight*n).toFixed(1)+' kg':t('Durability')+' '+wear+'%'
    return `<div class="item" draggable="true" data-entry="${i}" data-item="${key}">
      <button data-do="item:${i}" aria-label="${t(cmd.op)} ${t(def.name)}" title="${t(cmd.op)} ${t(def.name)} | ${info}">
        <span class="thumb">${itemArt(key)}${level?`<b class="tier tier${level}">${level}</b>`:''}</span>
        <span class="itemName">${t(def.name)}${def.group&&!training?` <small>${def.group}</small>`:''}${wear===null?'':`<i class="wear"><i style="width:${wear}%;background:${wear<30?'#ff7958':'#8ae2c5'}"></i></i>`}</span>
        ${n>1?`<strong>${n}</strong>`:wear!==null?`<small>${wear}%</small>`:''}</button>
      ${cmd.op==='use'?tool('discard:'+i,'Minus','Drop'):''}
      ${n>1?tool('split:'+i,'MoveRight','Split stack'):''}</div>`
  }
  const slots=p.slots.map((w,i)=>i===0?'':`<div class="slot ${i===p.slot?'equipped':''}" data-target="${i}">
    <strong>${i}</strong>
    ${i===5?(p.bag[p.throwable]?entry(p.throwable,p.bag[p.throwable],{id:p.throwable,op:'use'}):t('Empty')):w?
      entry(w.id,1,{op:'use',id:w.id,slot:i})+`<span>${guns[w.id].mag?w.ammo:''}</span><div class="mods">${['optic','tip','grip','stock','mag'].map(sock=>{
        const id=w.mods.find(k=>items[k].socket===sock)
        if(!id&&!Object.keys(items).some(k=>items[k].socket===sock&&fits(w,k)))return ''
        return `<div data-mount="${sock}">${id?entry(id,1,{op:'detach',id,slot:i}):`<small>${t(sock)}</small>`}</div>`
      }).join('')}</div>`:t('Empty')}</div>`).join('')
  modal('Inventory',`<div class="inventory"><section id="nearby" data-target="ground"><h3>${t('Nearby')}</h3>
    ${local.map(l=>(l.container?`<small>${t(l.container.startsWith('drop')?'Airdrop':'Cache')}</small>`:'')+entry(l.item,l.count,{op:'take',id:l.id},l.hp)).join('')||`<p>${t('Empty')}</p>`}</section>
    <section id="backpack" data-target="pack"><h3>${t('Pack')} &nbsp; ${Math.ceil(weight(p))} / ${capacity(p)}</h3>
      <meter min="0" max="${capacity(p)}" value="${weight(p)}" aria-label="${t('Pack capacity')}"></meter>
      ${Object.entries(p.bag).map(([key,n])=>entry(key,n,{op:'use',id:key})).join('')}</section>
    <section id="equipped"><h3>${t('Equipped')}</h3>
      <div class="worn">${['helmet'+p.helmet.level,'armor'+p.armor.level,'pack'+p.pack].filter(k=>items[k]).map(key=>entry(key,1,{id:key,op:'drop'},key.startsWith('helmet')?p.helmet.hp:p.armor.hp)).join('')}</div>${slots}
      
      ${isArena(s.config.mode)?loadouts(p):''}</section></div>`,true,
      s.config.mode==='training'?`<button data-do="bench">${icon('SlidersHorizontal',16)} ${t('Range bench')}</button>`:'')
  sections.forEach((id,i)=>el(id).scrollTop=old[i])
  const panel=document.querySelector<HTMLElement>('.inventory')!
  function send(cmd:Command){
    const key=cmd.op==='detach'?cmd.id:cmd.pack?local.find(l=>l.id===cmd.id)?.item:undefined
    if(key&&weight(p)+items[key].weight>capacity(p)+.00001){
      toast('Not enough pack space')
      return
    }
    controls.commands.push(cmd)
  }
  function activate(c:Command){
    if(c.op==='use'&&items[c.id]?.kind==='mod'){
      const match=attachmentTarget(p,c.id,training)
      if(!match){
        const duplicate=p.slots.some(w=>w&&attachmentFor(w,c.id,training))
        toast(duplicate?'Already equipped':'No compatible weapon')
        return
      }
      send({...c,slot:match.slot})
    }else send(c)
  }
  // Mouse drags should never also activate the item. Keep native button
  // activation for keyboards, touch and pens, including synthesized clicks.
  let pointer=''
  panel.onpointerdown=e=>{pointer=e.pointerType}
  panel.oncontextmenu=e=>{
    e.preventDefault()
    if(pointer==='touch'||pointer==='pen')return
    const entry=(e.target as HTMLElement).closest<HTMLElement>('[data-entry]')?.dataset.entry
    if(entry!==undefined)activate(all[+entry])
  }
  panel.onclick=e=>{
    const b=(e.target as HTMLElement).closest<HTMLElement>('button')
    const [act,idx]=b?.dataset.do?.split(':')||[]
    const c=all[+idx]
    if(!c)return
    if(act==='item'&&(!e.detail||pointer==='touch'||pointer==='pen'))activate(c)
    if(act==='discard')send({...c,op:'drop'})
    if(act==='split'){
      const ground=c.op==='take'
      const loot=ground?local.find(l=>l.id===c.id):undefined
      const n=loot?.count??p.bag[c.id]
      if(!n||n<=1)return
      const count=Math.floor(n/2)
      el('splitStack')?.remove()
      const row=b!.closest('.item')!
      row.insertAdjacentHTML('afterend',`<form id="splitStack">
        <div class="row"><strong>${t(items[loot?.item??c.id].name)}</strong><output>${count} / ${n}</output></div>
        <input type="range" aria-label="${t('Quantity')}" min="1" max="${n-1}" value="${count}">
        <div class="row"><button type="reset">${icon('X',16)} ${t('Cancel')}</button><button type="submit">${icon('Check',16)} ${t(ground?'Take':'Drop')}</button></div>
      </form>`)
      const form=el<HTMLFormElement>('splitStack')
      const slider=form.querySelector('input')!
      slider.oninput=()=>form.querySelector('output')!.value=slider.value+' / '+n
      form.onreset=()=>form.remove()
      form.onsubmit=e=>{
        e.preventDefault()
        send({...c,op:ground?'take':'drop',count:slider.valueAsNumber})
        form.remove()
      }
      form.scrollIntoView({block:'nearest'})
    }
  }
  const dragType='application/x-riftfall-item'
  panel.ondragstart=e=>{
    const row=(e.target as HTMLElement).closest<HTMLElement>('[data-entry]')
    if(!row||!e.dataTransfer)return
    e.dataTransfer.setData(dragType,row.dataset.entry!)
    e.dataTransfer.effectAllowed='move'
    panel.classList.add('dragging')
    const key=row.dataset.item!
    if(items[key].kind==='mod'){
      for(const slot of panel.querySelectorAll<HTMLElement>('.slot')){
        const w=p.slots[Number(slot.dataset.target)]
        if(w&&attachmentFor(w,key,training))
          slot.querySelector('[data-mount="'+items[key].socket+'"]')?.classList.add('compatible')
      }
    }
  }
  let active:HTMLElement|null=null
  function highlight(target:HTMLElement|null){
    if(target===active)return
    active?.classList.remove('dropTarget')
    active=target
    active?.classList.add('dropTarget')
  }
  panel.ondragend=()=>{
    highlight(null)
    panel.classList.remove('dragging')
    panel.querySelectorAll('.compatible').forEach(node=>node.classList.remove('compatible'))
  }
  panel.ondragover=e=>{
    if(!panel.classList.contains('dragging'))return
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-target]')
    highlight(target)
    if(target)e.preventDefault()
  }
  panel.ondragleave=e=>{
    if(!(e.relatedTarget instanceof Node)||!panel.contains(e.relatedTarget))highlight(null)
  }
  panel.ondrop=e=>{
    e.preventDefault()
    const target=(e.target as HTMLElement).closest<HTMLElement>('[data-target]')?.dataset.target
    const idx=e.dataTransfer?.getData(dragType)
    if(!idx)return
    const c=all[Number(idx)]
    if(!c||!target)return
    if(target==='ground'){
      if(c.op!=='take')send({...c,op:'drop'})
    }else if(target==='pack'){
      if(c.op==='take'){
        const item=local.find(l=>l.id===c.id)?.item
        send(item&&items[item].kind==='mod'?{...c,pack:true}:c)
      }else if(c.op==='detach')send(c)
    }else if(c.slot&&c.op==='use')send({op:'swap',id:String(c.slot),slot:+target})
    else {
      const key=c.op==='take'?local.find(l=>l.id===c.id)?.item:c.id
      if(!key)return
      const w=p.slots[+target], kind=items[key].kind
      if(kind==='mod'&&w&&attachmentFor(w,key,training)){
        if(!attachmentTarget(p,key,training,+target)){toast('Already equipped');return}
        if(c.op==='detach')send({op:'transfer',id:key,from:c.slot,slot:+target})
        else send({...c,slot:+target})
      }else if(kind==='weapon'&&(guns[key].slot===+target||guns[key].slot===1&&target==='2')){
        send({...c,slot:+target})
      }else if(kind==='throwable'&&target==='5'){
        if(c.op==='take')send(c)
        send({op:'equip',id:key})
      }else toast('Incompatible slot')
    }
  }
}
export function loadouts(p:Player){
  return `<label>${t('Next respawn')}</label><div class="kitList">${Object.entries(guns).filter(([,g])=>g.slot===1).map(([id,g])=>`<button data-do="loadout:${id}" aria-pressed="${id===p.loadout}">${t(g.name)}</button>`).join('')}</div>`
}
