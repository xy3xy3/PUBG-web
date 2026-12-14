import {guns,items,trainingKitFor,validTrainingKit,type Command,type Player,type TrainingKit} from '@rift/game'
import {ranges,type Prefs} from './controls.js'
import {t} from './i18n.js'
import {itemArt} from './itemArt.js'
import {el,esc,icon,modal,toast} from './ui.js'
import {changeMount,gearSlots,kitSlots,mounts,optionsFor,readTrainingSet,saveTrainingSet,suggestedSetup,trainingModels,type KitSlot} from './trainingSet.js'
import './trainingHelper.css'

const slotNames={primary:'Primary I',secondary:'Primary II',sidearm:'Sidearm'}
const gearNames={helmet:'Helmet',armor:'Armor',pack:'Pack'}
const adjustments=['general','vertical','shoulder','ads','zoom2','zoom3','zoom4','zoom6','zoom8'] as const
const model=(value:string)=>value.split('.')[0]
const modelName=(id:string)=>id?t(guns[id].name):t('None')
const option=(id:string,label:string,selected:string)=>
  `<option value="${esc(id)}"${id===selected?' selected':''}>${esc(label)}</option>`

function modelOptions(slot:KitSlot,selected:string){
  const ids=trainingModels(slot)
  const groups=new Set(ids.map(k=>guns[k].category))
  return (slot==='sidearm'?option('',t('None'),selected):'')+[...groups].map(group=>
    `<optgroup label="${t(group)}">${ids.filter(k=>guns[k].category===group).map(k=>
      option(k,modelName(k),selected)).join('')}</optgroup>`).join('')
}

function quickSensitivity(prefs:Prefs,save:()=>void){
  const root=el('helperTuning')
  root.innerHTML=`<summary>${icon('SlidersHorizontal',16)} ${t('Quick sensitivity')}</summary>
    <div>${adjustments.map(k=>{
      const [label,min,max]=ranges[k]
      return `<label>${t(label)}<input type="range" data-tune="${k}" min="${min}" max="${max}" value="${prefs.values[k]}"><output>${prefs.values[k]}</output></label>`
    }).join('')}</div>
    <button id="helperSaveTuning">${t('Save sensitivity')}</button>`
  const fields=adjustments.map(k=>root.querySelector<HTMLInputElement>(`[data-tune="${k}"]`)!)
  for(const field of fields)field.oninput=()=>{field.nextElementSibling!.textContent=field.value}
  el('helperSaveTuning').onclick=()=>{
    const old=adjustments.map(k=>prefs.values[k])
    adjustments.forEach((k,i)=>prefs.values[k]=fields[i].valueAsNumber)
    try{save();toast('Sensitivity saved')}
    catch{
      adjustments.forEach((k,i)=>prefs.values[k]=old[i])
      toast('Save failed')
    }
  }
}

export function trainingHelper(player:Player,prefs:Prefs,save:()=>void,send:(command:Command)=>void){
  const kit=trainingKitFor(player)
  let slot=kitSlots[player.slot-1]??'primary'
  let saved=readTrainingSet()
  modal('Training helper',`<div class="trHelper">
    <div class="trBody">
      <div id="helperSlots" role="group" aria-label="${t('Choose slot')}"></div>
      <div class="trEquipment">
        <div class="trTitle"><select id="helperModel" aria-label="${t('Pick a model')}"></select>
          <button id="helperSuggest">${icon('RotateCcw',15)} ${t('Suggested')}</button>
          <button id="helperClear">${t('Clear attachments')}</button>
        </div>
        <div id="helperMounts"></div>
        <h3>${t('Gear & supplies')}</h3>
        <div id="helperGear"></div>
        <small id="helperOverflow" hidden>${t('Smaller packs drop excess items.')}</small>
        <small>${t('Equipping replaces all three slots. Supplies only restores gear and replenishes items as space permits.')}</small>
      </div>
    </div>
    <details id="helperTuning"></details>
    <div class="trPreset">
      <div><strong id="helperSaved" role="status"></strong><small>${t('Saves separately from your lobby loadout.')}</small></div>
      <button id="helperSave">${icon('Download',16)}${t('Save set')}</button>
      <button id="helperLoad">${icon('Upload',16)}${t('Load & equip')}</button>
    </div>
    <div class="trFooter">
      <button id="helperGet">${icon('HeartPulse',17)} ${t('Supplies only')}</button>
      <button id="helperApply" class="primary">${t('Apply & resupply')} ${icon('Check',18)}</button>
    </div>
  </div>`,true,`<small class="trBadge">${t('Training only')}</small>`)
  const selector=el<HTMLSelectElement>('helperModel')
  function slots(){
    const panel=el('helperSlots')
    panel.innerHTML=kitSlots.map((key,i)=>{
      const id=model(kit[key])
      return `<button data-helper-slot="${key}" aria-pressed="${slot===key}">
        <span>${i+1} <em>${t(slotNames[key])}</em></span>
        ${id?itemArt(id):icon('Plus',22)}
        <strong>${esc(modelName(id))}</strong>
      </button>`
    }).join('')
    kitSlots.forEach((key,i)=>{
      const button=panel.children[i] as HTMLButtonElement
      button.onclick=()=>{
        slot=key
        refresh()
        ;(panel.children[i] as HTMLButtonElement).focus({preventScroll:true})
      }
    })
  }
  function refresh(){
    slots()
    const [id,...mods]=kit[slot].split('.')
    selector.innerHTML=modelOptions(slot,id)
    el<HTMLButtonElement>('helperSuggest').disabled=!id
    el<HTMLButtonElement>('helperClear').disabled=!mods.length
    const panel=el('helperMounts')
    panel.innerHTML=mounts.map(socket=>{
      const candidates=optionsFor(id,socket)
      if(!candidates.length)return ''
      const active=mods.find(key=>items[key].socket===socket)??''
      return `<label>${active?itemArt(active):icon('Plus',21)}
        <span>${t(socket)}</span>
        <select data-helper-socket="${socket}" aria-label="${t(socket)}">
          ${option('',t('None'),active)}
          ${candidates.map(key=>{
            const item=items[key]
            return option(key,t(item.name)+(item.group?' · '+item.group:''),active)
          }).join('')}
        </select>
      </label>`
    }).join('')||`<small>${t('No compatible attachments')}</small>`
    for(const socket of mounts){
      const field=panel.querySelector<HTMLSelectElement>(`[data-helper-socket="${socket}"]`)
      if(field)field.onchange=()=>{
        kit[slot]=changeMount(kit[slot],socket,field.value)
        refresh()
        panel.querySelector<HTMLSelectElement>(`[data-helper-socket="${socket}"]`)?.focus({preventScroll:true})
      }
    }
  }
  selector.onchange=()=>{kit[slot]=suggestedSetup(selector.value);refresh()}
  el('helperSuggest').onclick=()=>{kit[slot]=suggestedSetup(model(kit[slot]));refresh();toast('Recommended attachments loaded')}
  el('helperClear').onclick=()=>{kit[slot]=model(kit[slot]);refresh()}
  el('helperGear').innerHTML=gearSlots.map(key=>`<label>
    <span id="helper-${key}">${itemArt(key+kit[key])}</span>${t(gearNames[key])}
    <select data-helper-gear="${key}" aria-label="${t(gearNames[key])}">${[1,2,3].map(n=>option(String(n),'Lv.'+n,String(kit[key]))).join('')}</select>
  </label>`).join('')
  for(const key of gearSlots){
    const field=el('helperGear').querySelector<HTMLSelectElement>(`[data-helper-gear="${key}"]`)!
    field.onchange=()=>{
      kit[key]=+field.value
      el('helper-'+key).innerHTML=itemArt(key+kit[key])
      updateOverflow()
    }
  }
  function updateOverflow(){
    el('helperOverflow').hidden=kit.pack>=player.pack&&(!saved||saved.pack>=player.pack)
  }
  function showPreset(){
    updateOverflow()
    el('helperSaved').textContent=saved?t('Saved set')+' · '+kitSlots.map(key=>modelName(model(saved![key]))).join(' / '):t('No saved set')
    el<HTMLButtonElement>('helperLoad').disabled=!saved
  }
  function equip(set:TrainingKit){
    if(validTrainingKit(set))send({op:'practice',id:'training-kit',kit:{...set}})
  }
  el('helperSave').onclick=()=>{
    if(!saveTrainingSet(kit)){toast('Save failed');return}
    saved={...kit}
    showPreset()
    toast('Training set saved')
  }
  el('helperLoad').onclick=()=>{if(saved)equip(saved)}
  el('helperGet').onclick=()=>send({op:'practice',id:'supplies'})
  el('helperApply').onclick=()=>equip(kit)
  quickSensitivity(prefs,save)
  refresh()
  showPreset()
}
