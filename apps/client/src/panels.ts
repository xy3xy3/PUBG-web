import {attachmentFor,attachmentTarget,capacity,gearMax,weight,nearby,items,guns,isStarter,fits,isArena,type Player,type State,type Command} from '@rift/game'
import {modal,icon,el,tool,toast,esc} from './ui.js'
import {t} from './i18n.js'
import {controls} from './settings.js'
import {itemArt} from './itemArt.js'
import {inventoryDrag} from './inventoryDrag.js'
import {inventoryCharacter} from './inventoryCharacter.js'
import {medicineTimer,updateInventoryMedicine} from './inventoryMedicine.js'
import {accessibleTrunk,packRoom,trunkRoom,refuelTarget,foldableBike,portablePlacement} from '@rift/game'
import {reserveLabel} from './fieldHud.js'
import {trunkPanel} from './trunk.js'
import {fitsInPack,lootGroups,packGroups,splitAction} from './lootGroups.js'

// A separate action keeps normal take / drag / split semantics, and lets
// touch users launch a loose item even when their pack is already full.
function portableButton(id:string,key:string){
  return `<button type="button" class="portable-action" data-portable="${esc(id)}">${icon('ChevronRight',15)} ${t(id.startsWith('fold:')?'Pack bike':key==='bike'?'Unfold bike':'Launch raft')}</button>`
}

export function inventory(s:State,p:Player,current:()=>State=()=>s){
  const sections=['nearby','backpack','equipped']
  const old=sections.map(id=>el(id)?.scrollTop||0)
  const car=accessibleTrunk(s,p)
  const loose=p.car?[]:nearby(s,p)
  const local=[...loose,...(car?.trunk??[])]
  const collapsed=new Set([...document.querySelectorAll<HTMLElement>('#nearby details:not([open])')].map(d=>d.dataset.source))
  const bike=foldableBike(s,p)
  const groups=lootGroups(loose,s.players)
  const training=s.config.mode==='training'
  const all:Command[]=[]
  function entry(key:string,n:number,cmd:Command,hp?:number,room=n){
    const def=items[key]
    const i=all.push(cmd)-1
    const level=def.kind==='gear'?Number(key.at(-1)):0
    const wear=level&&!key.startsWith('pack')?Math.ceil(100*(hp??gearMax(level))/gearMax(level)):null
    const carried=cmd.op==='take'&&key==='repairKit'?local.find(l=>l.id===cmd.id)?.weapon:undefined
    const charge=cmd.op==='take'&&key==='repairKit'?(carried?.uses??3)+'/3':''
    const info=charge||(wear===null?(def.weight*n).toFixed(1)+' kg':t('Durability')+' '+wear+'%')
    return `<div class="item" draggable="true" data-entry="${i}" data-item="${key}" ${cmd.trunk?'data-trunk="'+esc(cmd.trunk)+'"':''} ${cmd.op==='take'?'data-loot="'+esc(cmd.id)+'"':''}>
      <button data-do="item:${i}" aria-label="${t(cmd.op)} ${t(def.name)}" title="${t(cmd.op)} ${t(def.name)} | ${info}">
        <span class="thumb">${itemArt(key)}${level?`<b class="tier tier${level}">${level}</b>`:''}</span>
        <span class="itemName">${t(def.name)}${def.group&&!training?` <small>${def.group}</small>`:''}${wear===null?'':`<i class="wear"><i style="width:${wear}%;background:${wear<30?'#ff7958':'#8ae2c5'}"></i></i>`}</span>
        ${charge?`<strong>${charge}</strong>`:room<n?`<span class="itemFit"><strong>${n}</strong><small>${t('Fits {0}',room)}</small></span>`:n>1?`<strong>${n}</strong>`:wear!==null?`<small>${wear}%</small>`:''}</button>
      ${cmd.op==='use'?tool('discard:'+i,'Minus','Drop'):''}
      ${n>1?tool('split:'+i,'MoveRight','Split stack'):''}</div>`
  }
  const cargo=car?trunkPanel(car,(car.trunk??[]).map(l=>
    entry(l.item,l.count,{op:'take',id:l.id,trunk:car.id},l.hp,fitsInPack(p,l))
  ).join(''),collapsed.has(car.id)):''
  const labels=['','Primary I','Primary II','Sidearm','Melee','Throwable']
  const slots=p.slots.map((w,i)=>{
    if(!i)return ''
    const throwable=i===5&&p.bag[p.throwable]?p.throwable:undefined
    const key=throwable||w?.id
    const def=w&&guns[w.id]
    const ammo=w?.uses?`<span class="slot-ammo"><b>${w.uses}</b> / 3</span>`:w&&def?.mag?`<span class="slot-ammo"><small>${t(def.ammo?items[def.ammo].name:'Sealed charge')}</small><b>${w.ammo}</b> / ${reserveLabel(p,w.id,s.config.mode)}</span>`:''
    const sockets=w?['optic','tip','grip','stock','mag'].map(sock=>{
      const id=w.mods.find(k=>items[k].socket===sock)
      if(!id&&!Object.keys(items).some(k=>items[k].socket===sock&&fits(w,k)))return ''
      return `<div data-mount="${sock}">${id?entry(id,1,{op:'detach',id,slot:i}):`<small>${t(sock)}</small>`}</div>`
    }).join(''):''
    const content=throwable?entry(throwable,p.bag[throwable],{id:throwable,op:'use'}):
      w?entry(w.id,1,{op:'use',id:w.id,slot:i}):`<span class="slot-empty">${t('Empty')}</span>`
    const kind=i<3?'primary-slot':i===3?'sidearm-slot':'utility-slot'
    return `<div class="slot ${kind}${i===p.slot?' equipped':''}" data-target="${i}" role="group" aria-label="${t(labels[i])}">
      <div class="slot-title"><strong>${i}</strong><span>${t(key?items[key].name:labels[i])}</span>${ammo}</div>
      ${content}${sockets?`<div class="mods">${sockets}</div>`:''}
    </div>`
  }).join('')
  const worn=[['helmet','Helmet','HardHat',p.helmet.level,p.helmet.hp],
    ['armor','Armor','Shield',p.armor.level,p.armor.hp],
    ['pack','Pack','Backpack',p.pack,undefined]] as const
  const gear=worn.map(([kind,label,picture,level,hp])=>{
    const id=kind+level
    const content=items[id]?entry(id,1,{id,op:'drop'},hp):
      `<span class="gear-empty">${icon(picture,24)}${t(label)}</span>`
    return `<div class="gear-cell" data-gear="${kind}">${content}</div>`
  }).join('')
  const used=weight(p),limit=capacity(p)
  const empty=`<p class="inventory-empty">${t('Empty')}</p>`
  modal('Inventory',`<div class="inventory">
    <section id="nearby" data-target="ground">
      <h3>${t(p.car?'Ground':'Nearby')}<span>${p.car?'':loose.length}</span></h3>
      ${p.car?`<p class="inventory-empty">${t('Drop outside the vehicle')}</p>`:''}
      ${bike?portableButton('fold:'+bike.id,'bike'):''}
      ${cargo}
      ${groups.length?`<small class="lootTip">${t('Right-click: take · Shift: half · Ctrl: choose')}</small>`:''}
      ${groups.map(g=>`<details class="lootSource" data-source="${esc(g.id)}" ${collapsed.has(g.id)?'':'open'}>
        <summary><span>${t(g.label)}${g.owner?' · '+esc(g.owner):''}</span><b>${g.rows.length}</b></summary>
        ${g.rows.map(l=>entry(l.item,l.count,{op:'take',id:l.id,pickup:'menu'},l.hp,fitsInPack(p,l))+
          (!l.container&&items[l.item].kind==='portable'?portableButton('deploy:'+l.id,l.item):'')).join('')}
      </details>`).join('')||(!p.car&&!bike?empty:'')}
    </section>
    <section id="backpack" data-target="pack">
      <h3>${t('Pack')}<span>${Math.ceil(used)} / ${limit}</span>
        <meter min="0" max="${limit}" value="${used}" aria-label="${t('Pack capacity')}"></meter>
      </h3>
      ${packGroups(p.bag).map(([label,rows])=>`<h4>${t(label)}</h4>`+
        rows.map(([key,n])=>entry(key,n,{op:'use',id:key})+
          (!p.car&&items[key].kind==='portable'?portableButton(key,key):'')).join('')).join('')||empty}
    </section>
    <div class="inventory-character">
      <div class="character-preview" aria-hidden="true">${inventoryCharacter(p)}</div>
      <div class="worn">${gear}</div>
    </div>
    <section id="equipped"><h3>${t('Equipped')}</h3>
      <div class="slot-list">${slots}</div>
      ${isArena(s.config.mode)?loadouts(p):''}
    </section></div>`,true,
    medicineTimer+(training?`<button data-do="bench">${icon('SlidersHorizontal',16)} ${t('Range bench')}</button>`:''))
  updateInventoryMedicine(p)
  sections.forEach((id,i)=>el(id).scrollTop=old[i])
  const panel=document.querySelector<HTMLElement>('.inventory')!
  const store=panel.querySelector<HTMLButtonElement>('#storeMode')
  const storing=()=>store?.getAttribute('aria-pressed')==='true'
  const toTrunk=(c:Command)=>({...c,trunk:car!.id})
  function send(cmd:Command){
    if(cmd.trunk&&p.task){toast('Finish current action first');return}
    if(car&&cmd.trunk&&cmd.op==='drop'&&!trunkRoom(car,cmd.id,p.slots[cmd.slot||p.slot])){toast('Trunk full');return}
    const loot=cmd.op==='take'?local.find(l=>l.id===cmd.id):undefined
    const key=cmd.op==='detach'?cmd.id:cmd.pack?loot?.item:undefined
    if((loot&&!fitsInPack(p,loot))||(key&&weight(p)+items[key].weight>capacity(p)+.00001)){
      toast('Not enough pack space')
      return
    }
    controls.commands.push(cmd)
  }
  function usePortable(id:string){
    // Use the latest network snapshot, not the facing at menu-open time.
    const world=current(),actor=world.players.find(q=>q.id===p.id)
    if(!actor)return
    if(actor.task){toast('Finish current action first');return}
    if(id.startsWith('fold:')){
      if(!foldableBike(world,actor,id.slice(5))){toast('Stop and empty the bike and make room in your pack');return}
    }else if(!portablePlacement(world,actor,id)){
      const kind=id.startsWith('deploy:')?local.find(l=>l.id===id.slice(7))?.item:id
      toast(kind==='raft'?'Face open water from shore or the surface':'Face clear, level ground')
      return
    }
    send({op:'use',id})
    controls.ui('inventory')
  }
  function activate(c:Command){
    if(c.trunk&&c.op!=='take'){send({...c,op:'drop'});return}
    if(c.op==='use'&&items[c.id]?.kind==='portable'){usePortable(c.id);return}
    if(c.op==='use'&&c.id==='gasCan'){
      if(p.task){toast('Finish current action first');return}
      if(!refuelTarget(s,p)){toast('Stop in or beside a vehicle with room for fuel');return}
      send(c)
      controls.ui('inventory') // reveal the normal timed-action HUD
      return
    }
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
    const row=(e.target as HTMLElement).closest<HTMLElement>('[data-entry]')
    if(!row)return
    const entry=all[Number(row.dataset.entry)]
    if(!entry)return
    const c=storing()&&entry.op!=='take'?toTrunk(entry):entry
    if(!quickSplit(e,c,row,e.altKey&&e.button===2))activate(c)
  }
  panel.onclick=e=>{
    const b=(e.target as HTMLElement).closest<HTMLElement>('button')
    if(b?.dataset.portable){usePortable(b.dataset.portable);return}
    if(store&&b===store){
      store.setAttribute('aria-pressed',String(!storing()))
      return
    }
    const [act,idx]=b?.dataset.do?.split(':')||[]
    const c=all[+idx]
    if(!c)return
    if(act==='item'&&storing()&&c.op!=='take')activate(toTrunk(c))
    else if(act==='item'&&(!e.detail||pointer==='touch'||pointer==='pen'))activate(c)
    if(act==='discard')send({...c,op:'drop'})
    if(act==='split')choose(storing()&&c.op!=='take'?toTrunk(c):c,b!.closest<HTMLElement>('.item')!)
  }
  function choose(c:Command,row:HTMLElement,typed=false){
    const ground=c.op==='take'
    const loot=ground?local.find(l=>l.id===c.id):undefined
    const n=loot?.count??p.bag[c.id]
    if(!n||n<=1)return
    const room=loot?(c.trunk&&c.pack?packRoom(p,loot.item):fitsInPack(p,loot)):car&&c.trunk?trunkRoom(car,c.id):n
    const max=Math.min(typed?n:n-1,room)
    if(!max){toast(loot?'Not enough pack space':'Trunk full');return}
    const count=Math.min(max,Math.floor(n/2))
    el('splitStack')?.remove()
    row.insertAdjacentHTML('afterend',`<form id="splitStack">
      <div class="row"><strong>${t(items[loot?.item??c.id].name)}</strong><output>${count} / ${n}</output></div>
      <input type="range" aria-label="${t('Quantity')}" min="1" max="${max}" value="${count}">
      <div class="row"><button type="reset">${icon('X',16)} ${t('Cancel')}</button><button type="submit">${icon('Check',16)} ${t(ground?'Take':c.trunk?'Store in trunk':'Drop')}</button></div>
    </form>`)
    const form=el<HTMLFormElement>('splitStack')
    form.dataset.count=String(n)
    if(c.trunk)form.dataset.trunk=c.trunk
    if(ground)form.dataset.loot=c.id
    else form.dataset.item=c.id
    const slider=form.querySelector('input')!
    const output=form.querySelector('output')!
    slider.oninput=()=>output.value=slider.value+' / '+n
    if(typed){
      // Keep the touch split button's slider-only UI. Keyboard drags also
      // support typing the amount directly and confirming it with Enter.
      const amount=slider.cloneNode() as HTMLInputElement
      amount.type='number'
      amount.required=true
      output.before(amount)
      output.value='/ '+n
      slider.oninput=()=>amount.value=slider.value
      amount.oninput=()=>{if(amount.validity.valid)slider.value=amount.value}
      amount.onkeydown=e=>{
        if(e.key!=='Tab'&&e.key!=='Escape')e.stopPropagation()
      }
      amount.focus({preventScroll:true})
      amount.select()
    }
    form.onreset=()=>form.remove()
    form.onsubmit=e=>{
      e.preventDefault()
      if(!form.isConnected||!form.checkValidity())return
      form.remove()
      if(c.trunk){
        // The shared cargo may have changed while we were choosing a count.
        const world=current(),actor=world.players.find(q=>q.id===p.id)
        const vehicle=actor&&accessibleTrunk(world,actor)
        if(!actor||vehicle?.id!==c.trunk)return
        const available=ground?vehicle.trunk?.find(l=>l.id===c.id)?.count:actor.bag[c.id]
        if(available!==n)return
      }
      send({...c,op:ground?'take':'drop',count:slider.valueAsNumber})
    }
    form.scrollIntoView({block:'nearest'})
  }
  let dragCustom=false,nativeEntry:string|undefined
  function quickSplit(e:MouseEvent,c:Command,row:HTMLElement,altRight=false){
    const loot=c.op==='take'?local.find(l=>l.id===c.id):undefined
    const total=c.op==='take'?loot?.count:p.bag[c.id]
    // Explicit counts must go into the pack; automatic fitting can take
    // just one piece from a stack even when a larger count was requested.
    if(c.trunk&&loot&&items[loot.item].kind==='mod')c={...c,pack:true}
    const custom=e.ctrlKey||e.metaKey||!!c.trunk&&dragCustom
    const move=splitAction(c,total??0,e.shiftKey,custom,altRight)
    if(!move)return false
    if(move==='choose')choose(c,row,!!c.trunk)
    else send(move)
    return true
  }
  const dragType='application/x-riftfall-item'
  panel.ondragstart=e=>{
    const row=(e.target as HTMLElement).closest<HTMLElement>('[data-entry]')
    if(!row||!e.dataTransfer)return
    nativeEntry=row.dataset.entry!
    dragCustom=e.ctrlKey||e.metaKey
    e.dataTransfer.setData(dragType,nativeEntry)
    e.dataTransfer.effectAllowed='move'
    beginDrag(row)
  }
  function beginDrag(row:HTMLElement){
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
  panel.ondragend=endDrag
  function endDrag(){
    dragCustom=false
    nativeEntry=undefined
    highlight(null)
    panel.classList.remove('dragging')
    panel.querySelectorAll('.compatible').forEach(node=>node.classList.remove('compatible'))
  }
  function mouseDestination(event:DragEvent){
    const hit=event.target instanceof Element?event.target:null
    const direct=hit?.closest<HTMLElement>('[data-target]')
    if(direct&&panel.contains(direct))return direct
    const cmd=nativeEntry===undefined?undefined:all[Number(nativeEntry)]
    // Forgive slight undershoot/overshoot only when moving something into
    // the pack. Explicit slots and gear cells never become implicit pickups.
    if((cmd?.op!=='take'&&cmd?.op!=='detach')||
       !matchMedia('(min-width:1001px) and (min-height:641px)').matches||
       !hit||!panel.contains(hit)||hit.closest('[data-gear],#equipped,button,input'))return null
    const pack=panel.querySelector<HTMLElement>('#backpack')!
    const nearby=panel.querySelector<HTMLElement>('#nearby')!.getBoundingClientRect()
    const box=pack.getBoundingClientRect()
    const {clientX:x,clientY:y}=event
    if(y<box.top||y>=box.bottom)return null
    return (x>=nearby.right&&x<box.left)||(x>=box.right&&x<=box.right+36)?pack:null
  }
  panel.ondragover=e=>{
    if(!panel.classList.contains('dragging'))return
    const target=mouseDestination(e)
    highlight(target)
    if(target){
      e.preventDefault()
      // Ctrl normally requests a copy. Only a real transfer is allowed;
      // otherwise some browsers cancel the drop instead of asking quantity.
      if(e.dataTransfer)e.dataTransfer.dropEffect='move'
    }
  }
  panel.ondragleave=e=>{
    if(!(e.relatedTarget instanceof Node)||!panel.contains(e.relatedTarget))highlight(null)
  }
  panel.ondrop=e=>{
    e.preventDefault()
    if(!panel.classList.contains('dragging'))return
    const target=mouseDestination(e)?.dataset.target
    const idx=e.dataTransfer?.getData(dragType)
    if(idx&&idx===nativeEntry)dropItem(e,idx,target)
    endDrag()
  }
  inventoryDrag(panel,beginDrag,highlight,endDrag,dropItem)
  function dropItem(e:MouseEvent,idx:string,target?:string){
    const original=all[Number(idx)]
    if(!original||!target)return
    // Copy before quickSplit so Shift and the later quantity confirmation
    // keep this drop's method without mutating the row's next menu action.
    const groundKey=original.op==='take'?local.find(l=>l.id===original.id)?.item:undefined
    const toPack=target==='pack'&&groundKey&&items[groundKey].kind==='mod'
    const c:Command=original.op==='take'?{...original,pickup:'drag',...(toPack?{pack:true}:{})}:original
    const row=panel.querySelector<HTMLElement>('[data-entry="'+Number(idx)+'"]')
    if(target==='trunk'){
      if(!car||c.op==='take')return
      const item=toTrunk(c)
      if(!row||!quickSplit(e,item,row))send({...item,op:'drop'})
      return
    }
    if(row&&((target==='ground'&&c.op==='use')||(target==='pack'&&c.op==='take'))&&quickSplit(e,c,row))return
    if(target==='ground'){
      if(c.op!=='take')send({...c,op:'drop'})
    }else if(target==='pack'){
      if(c.op==='take'||c.op==='detach')send(c)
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
        // Ground transfers are asynchronous: select only after a successful take.
        if(c.op==='take')send({...c,slot:5})
        else send({op:'equip',id:key})
      }else toast('Incompatible slot')
    }
  }
}
export function loadouts(p:Player){
  return `<label>${t('Next respawn')}</label><div class="kitList">${Object.entries(guns).filter(([id])=>isStarter(id)).map(([id,g])=>`<button data-do="loadout:${id}" aria-pressed="${id===p.loadout}">${t(g.name)}</button>`).join('')}</div>`
}
