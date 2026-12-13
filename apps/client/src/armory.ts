import {guns,items,isStarter,fits,defaultMods,magSize,previewDamage,reloadTime,drawTime,stowTime,tuning,weapon,zones,throwables,MEDICINE_IDS,defaultKit,startingWeight,throwableBudget,validKit,type Player,type State} from '@rift/game'
import {displayModel} from './preview.js'
import {pointReport} from './pointReport.js'
import {drawPatterns,pattern,patternRuns,recorded,type TestPose} from './pattern.js'
import {profile} from './lobby.js'
import {lastModel,loadPreset,rememberModel,savePreset,saveStartingKit,limitedMedicineDefaults} from './presets.js'
import {itemArt} from './itemArt.js'
import {t} from './i18n.js'
import {el,modal,icon} from './ui.js'
import './armory.css'

type Session={state:State;player:Player;apply:(id:string)=>void}
const options=(keys:string[],labels:string[])=>keys.map((k,i)=>`<option value="${k}">${t(labels[i])}</option>`).join('')
function catalog(primaryOnly=false){
  const keys=Object.keys(guns).filter(k=>guns[k].mag&&guns[k].category!=='Utility'&&(!primaryOnly||isStarter(k)))
  return [...new Set(keys.map(k=>guns[k].category))].map(type=>{
    const list=keys.filter(k=>guns[k].category===type)
    return `<optgroup label="${t(type)}">${options(list,list.map(k=>guns[k].name))}</optgroup>`
  }).join('')
}
const select=(id:string)=>el<HTMLSelectElement>(id)
const stat=(name:string,value:string|number)=>`<span>${t(name)}<b>${value}</b></span>`

const slots=['primary','secondary'] as const
const gear=['helmet','armor','pack'] as const
const supplies=[...MEDICINE_IDS,...throwables]
function supplyRows(ids:readonly string[]){
  return ids.map(id=>{
    const name=t(items[id].name)
    return `<div class="supplyCount">${itemArt(id)}<label for="kit-${id}">${name}<small>${t('{0} each',items[id].weight)}</small></label>
      <button data-less="${id}" aria-label="${t('Decrease {0}',name)}">${icon('Minus',16)}</button>
      <input id="kit-${id}" type="number" inputmode="numeric" min="0" step="1">
      <button data-more="${id}" aria-label="${t('Increase {0}',name)}">${icon('Plus',16)}</button></div>`
  }).join('')
}
function startingPanel(){
  return `<div id="starting">
    <div class="kitWeapons">${slots.map((key,i)=>`
      <div class="kitWeapon">
        <button data-preview="${key}" title="${t('Model')}"><b>${i+1}</b><span></span></button>
        <select id="kit-${key}" aria-label="${t(i?'Primary II':'Primary I')}">${catalog(true)}</select>
      </div>`).join('')}</div>
    <div class="kitGear">${gear.map((key,i)=>`<label><span id="art-${key}"></span>${t(['Helmet','Armor','Pack'][i])}
      <select id="kit-${key}">${options(['1','2','3'],['Lv.1','Lv.2','Lv.3'])}</select></label>`).join('')}</div>
    <div class="row kitBudget"><strong>${t('Starting supplies')}</strong>
      <span>${t('Capacity')} <output id="throwBudget"></output> · ${t('Remaining')} <output id="supplyRoom"></output></span>
    </div>
    <div class="supplyNote">${t('The pack reserves {0} for automatic supplies. Team, free-for-all and training only.',60)}</div>
    <div class="supplyNote" id="medicineNotice" hidden>${t('Medicine defaults were reduced to fit your saved pack.')}</div>
    <div class="kitSupplies">
      <section><h3>${t('Medicines')}</h3>${supplyRows(MEDICINE_IDS)}</section>
      <section><h3>${t('Throwable')}</h3>${supplyRows(throwables)}</section>
    </div>
  </div>`
}

export function armory(session?:Session){
  const p=session?.player,held=p?.slots[p.slot]
  const current=[held,p?.slots[1],p?.slots[2]].find(w=>w&&guns[w.id].mag&&guns[w.id].category!=='Utility')
  const initial=current?.id??lastModel(profile.kit.primary)
  function restore(id:string){
    const mods=loadPreset(id)
    el('presetStatus').textContent=mods?t('Preset saved'):''
    return weapon(id,mods??(current?.id===id?current.mods.slice():defaultMods(id)))
  }
  modal(session?'Range bench':'Armory',`<div class="bench">
    <div class="benchSetup">
      <div class="row"><select id="model" aria-label="${t('Model')}">${catalog()}</select><strong id="family"></strong></div>
      <canvas id="preview"></canvas>
      <div class="benchStats" id="spec"></div>
      <div id="sockets"></div>
      <div class="benchStats" id="adjust"></div>
    </div>
    <div class="benchDetails">
    ${session?'':`<div class="choices benchTabs"><button id="startTab" aria-pressed="true">${t('Starting loadout')}</button><button id="patternTab" aria-pressed="false">${t('Test pattern')}</button></div>${startingPanel()}`}
    <div class="benchReport" id="benchReport" ${session?'':'hidden'}>
      <div class="row">
        <strong>${t('Test pattern')}</strong>
        <select id="aimTest" aria-label="${t('Aim input')}">${options(['ads','shoulder','hip'],['ADS','Shoulder','Hip fire'])}</select>
        <select id="moveTest" aria-label="${t('Movement')}">${options(['0','1'],['Stationary','Moving'])}</select>
      </div>
      <div class="plots">
        <div id="patternNames"></div>
        <canvas id="pattern" height="350" width="1040"></canvas>
        <div id="patternCount"></div>
      </div>
      <section class="plotPanel" aria-label="${t('Scatter summary')}">
        <div class="plotTools">
          <button id="pinPlot" title="${t('Keep this setup while browsing other models')}"></button>
          <button id="clearPlots" hidden>${t('Clear pins')}</button>
          <button id="copyPlots"></button>
        </div>
        <div id="plotSummary"></div>
        <textarea id="copyFallback" aria-label="${t('Copy table')}" readonly hidden></textarea>
      </section>
      <div class="row"><strong id="dmgTitle"></strong>
        <label>${t('Target gear')} <select id="gearTest">${options(['0','1','2','3'],['None','Lv.1','Lv.2','Lv.3'])}</select></label>
      </div>
      <label class="row">${t('Distance')}<input type="range" min="0" max="400" step="5" value="25" id="distance"><output id="distanceOut"></output></label>
      <div class="benchStats" id="damageStats"></div>
      <div class="benchStats" id="timings"></div>
    </div>
    </div>
    <div class="benchActions">
      ${session?'':`<button id="setKit">${t('Set slot 1')}</button><button id="setSecond">${t('Set slot 2')}</button>
        <button class="tool" id="resetKit" title="${t('Reset loadout')}" aria-label="${t('Reset loadout')}">${icon('RotateCcw')}</button>`}
      <button class="primary" id="practice">${t(session?'Apply loadout':'Test in range')} ${icon(session?'Check':'ChevronRight')}</button>
    </div>
  </div>`,true,'<span id="presetStatus" role="status"></span>')
  let setup=restore(initial)
  const model=select('model'),distance=el<HTMLInputElement>('distance')
  model.value=setup.id
  const update=displayModel(el<HTMLCanvasElement>('preview'),setup)
  const summarize=pointReport()
  function damage(){
    const range=distance.valueAsNumber
    el('distanceOut').textContent=range+' m'
    el('copyFallback').hidden=true
    el('damageStats').innerHTML=zones.map(zone=>stat(zone,previewDamage(setup.id,zone,range,+select('gearTest').value).toFixed(1))).join('')
  }
  function report(){
    const g=guns[setup.id],count=Math.min(30,g.mag)
    const pose:TestPose={aim:select('aimTest').value as Player['aim'],stance:'stand',vx:+select('moveTest').value*3,vz:0,motion:'ground'}
    const mount=(id:string)=>items[id].socket==='grip'
    const grips=Object.keys(items).filter(k=>mount(k)&&fits(setup,k)&&!setup.mods.includes(k))
    const columns=[weapon(setup.id),setup,...grips.map(k=>weapon(setup.id,[...setup.mods.filter(m=>!mount(m)),k]))]
    const labels=['Base setup','Current setup',...grips.map(k=>items[k].name)]
    const plots=columns.map(w=>pattern(w,pose,count))
    const history=session?recorded(session.state,session.player,setup.id):[]
    if(history.length){plots.push(history);labels.push('Live group')}
    el('patternNames').innerHTML=labels.map(label=>`<span>${t(label)}</span>`).join('')
    el('patternCount').innerHTML=`<span>${t('Simulation')} · ${patternRuns} &times; ${count} ${t('Shots')}</span>`+(history.length?`<span>${t('Live group')} &middot; ${history.length}</span>`:'')
    summarize(setup,pose,plots,history)
    drawPatterns(el<HTMLCanvasElement>('pattern'),plots)
    damage()
  }
  function refresh(){
    const g=guns[setup.id],m=tuning(setup)
    el('family').textContent=(g.supplyOnly?t('Air supply')+' / ':'')+t(g.category)+' / '+t(g.ammo?items[g.ammo].name:'Sealed charge')
    el('dmgTitle').textContent=t(g.pellets?'Per pellet':'Damage')
    el('spec').innerHTML=stat('Damage',g.damage+(g.pellets?' &times; '+g.pellets:''))+stat('Rate',Math.round(60/g.interval)+' RPM')+
      stat('Capacity',magSize(setup))+stat('Velocity',g.speed+' m/s')
    const seconds=(n:number)=>n.toFixed(2)+' s'
    el('timings').innerHTML=(g.ammo?stat('Empty reload',seconds(reloadTime({...setup,ammo:0})))+
      stat('1 left',seconds(reloadTime({...setup,ammo:1}))):stat('Capacity',t('Sealed charge')))+stat('Stow',seconds(stowTime(setup)))+
      (g.slot===1?stat('Draw 1',seconds(drawTime(setup,1)))+stat('Draw 2',seconds(drawTime(setup,2))):
        stat('Draw 3',seconds(drawTime(setup,3))))
    const changes=[m.vertical,m.horizontal,m.first*m.vertical,m.recovery,m.ads,m.shake,m.sway,m.spread,m.spread*m.hipSpread]
    el('adjust').innerHTML=['Vertical kick','Horizontal kick','First kick','Recovery','ADS speed','Shake','Weapon sway','Spread','Hip spread'].map((k,i)=>{
      const delta=Math.round((changes[i]-1)*100)
      const penalty=k==='Recovery'||k==='ADS speed'?delta<0:delta>0
      return stat(k,delta?`<em${penalty?' class="penalty"':''}>${delta>0?'+':''}${delta}%</em>`:'0%')
    }).join('')
    const id=[setup.id,...setup.mods].join('.')
    if(session)el('practice').onclick=()=>session.apply(id)
    else{
      el('practice').dataset.do=el('benchReport').hidden?'testSetup':'testSetup:'+id
      slots.forEach((key,i)=>{
        const btn=el(i?'setSecond':'setKit')
        btn.hidden=!isStarter(setup.id)
        btn.setAttribute('aria-pressed',String(profile.kit[key]===setup.id))
        btn.onclick=()=>assignSlot(key,setup.id)
      })
    }
    update(setup)
    if(!el('benchReport').hidden)report()
  }
  function sockets(){
    const panel=el('sockets')
    panel.innerHTML=['optic','tip','grip','stock','mag'].map(socket=>{
      const keys=Object.keys(items).filter(k=>items[k].socket===socket&&fits(setup,k))
      const labels=keys.map(k=>t(items[k].name)+(items[k].group?' ('+items[k].group+')':''))
      return keys.length?`<label>${t(socket)}<select data-socket="${socket}">${options(['',...keys],['None',...labels])}</select></label>`:''
    }).join('')
    const fields=Array.from(panel.querySelectorAll('select'))
    if(!fields.some(field=>field.dataset.socket==='optic')){
      const note=document.createElement('small')
      note.textContent=t('No optic slot')
      panel.append(note)
    }
    for(const field of fields)field.value=setup.mods.find(k=>items[k].socket===field.dataset.socket)??''
    panel.onchange=()=>{
      setup=weapon(model.value,fields.map(field=>field.value).filter(Boolean))
      el('presetStatus').textContent=t(savePreset(setup.id,setup.mods)?'Preset saved':'Save failed')
      refresh()
    }
    refresh()
  }
  function preview(id:string){
    model.value=id
    if(!session)rememberModel(model.value)
    setup=restore(model.value)
    sockets()
  }
  model.onchange=()=>preview(model.value)
  function assignSlot(key:typeof slots[number],id:string){
    if(!isStarter(id))return
    profile.kit[key]=id
    preview(id)
    saveKit()
  }
  function syncKit(){
    const kit=profile.kit
    for(const key of slots){
      const id=kit[key],button=el('starting').querySelector<HTMLButtonElement>('[data-preview="'+key+'"]')!
      select('kit-'+key).value=id
      button.querySelector('span')!.innerHTML=itemArt(id)
      button.setAttribute('aria-label',t(guns[id].name))
      button.onclick=()=>preview(id)
    }
    for(const key of gear){
      select('kit-'+key).value=String(kit[key])
      el('art-'+key).innerHTML=itemArt(key+kit[key])
    }
    const used=startingWeight(kit),limit=throwableBudget(kit.pack)
    el('throwBudget').textContent=used+' / '+limit
    el('supplyRoom').textContent=String(limit-used)
    el('medicineNotice').hidden=!limitedMedicineDefaults
    for(const id of supplies){
      const input=el<HTMLInputElement>('kit-'+id)
      const count=throwables.includes(id)?kit.throwables[id]:kit.medicines[id]
      input.value=String(count)
      input.max=String(count+Math.floor((limit-used)/items[id].weight))
      ;(input.previousElementSibling as HTMLButtonElement).disabled=input.value==='0'
      ;(input.nextElementSibling as HTMLButtonElement).disabled=input.value===input.max
    }
  }
  function saveKit(){
    el('presetStatus').textContent=t(saveStartingKit(profile.kit)?'Preset saved':'Save failed')
    syncKit()
  }
  if(!session){
    const tab=(pattern:boolean)=>{
      el('starting').hidden=pattern
      el('benchReport').hidden=!pattern
      el('startTab').setAttribute('aria-pressed',String(!pattern))
      el('patternTab').setAttribute('aria-pressed',String(pattern))
      el('practice').dataset.do=pattern?'testSetup:'+[setup.id,...setup.mods].join('.'):'testSetup'
      if(pattern)report()
    }
    el('startTab').onclick=()=>tab(false)
    el('patternTab').onclick=()=>tab(true)
    for(const key of slots)select('kit-'+key).onchange=()=>assignSlot(key,select('kit-'+key).value)
    for(const key of gear)select('kit-'+key).onchange=()=>{
      const next={...profile.kit,[key]:+select('kit-'+key).value}
      if(!validKit(next)){
        el('presetStatus').textContent=t('Reduce supplies first')
        syncKit()
        return
      }
      profile.kit=next
      saveKit()
    }
    for(const id of supplies){
      const input=el<HTMLInputElement>('kit-'+id)
      const change=(value:number)=>{
        const counts=throwables.includes(id)?profile.kit.throwables:profile.kit.medicines
        counts[id]=Number.isFinite(value)?Math.min(+input.max,Math.max(0,Math.floor(value))):0
        saveKit()
      }
      input.onchange=()=>change(input.valueAsNumber)
      ;(input.previousElementSibling as HTMLButtonElement).onclick=()=>change(+input.value-1)
      ;(input.nextElementSibling as HTMLButtonElement).onclick=()=>change(+input.value+1)
    }
    el('resetKit').onclick=()=>{
      profile.kit=defaultKit()
      preview(profile.kit.primary)
      saveKit()
    }
    syncKit()
  }
  select('aimTest').onchange=select('moveTest').onchange=report
  distance.oninput=select('gearTest').onchange=damage
  sockets()
}
