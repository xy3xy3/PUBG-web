import {assign, aimStyles, cameraSides, Controls, defaultAim, defaults, keys, mapKeyboardKeys, seatKeys, parsePrefs, preferences, ranges, short, shadowLevels, type AimStyle, type Flag, type Key, type Behavior,type Range} from './controls.js'
import {el, esc, modal, choices, tool, toast, languagePicker,icon,type Icon} from './ui.js'
import {frameLimits,isFrameLimit} from './frameLimit.js'
import {motionModes,reduceMotion} from './motion.js'
import {graphicsInfo} from './diagnostics.js'
import {t} from './i18n.js'
import {pubgKeyboardPreset} from './pubgKeyPreset.js'
import {openFootstepClinic} from './footstepClinic.js'
import {mountCalibration} from './mouseCalibration.js'
import './settings.css'

function load(){
  try{return parsePrefs(localStorage.getItem('controls')!,true)}catch{return preferences()}
}
export const controls=new Controls(load())
const tabs=['Graphics','Audio','Sensitivity','Controls','Gameplay']
const groups:Record<string,{icon:Icon;keys:Key[]}>={
  Movement:{icon:'Navigation',keys:['forward','back','left','right','sprint','autoRun','walk','jump','vault','crouch','prone','leanL','leanR','dive','free','pov']},
  Combat:{icon:'Crosshair',keys:['fire','ads','shoulder','focus','reload','mode','zoomIn','zoomOut','holster','slot1','slot2','slot3','slot4','kick','readyThrow']},
  Items:{icon:'Backpack',keys:['interact','healWheel','heal','boost','useMed','useAid','useBandage','useDrink','usePain','useStim','slot5','cycle','toss','selectFrag','selectSmoke','selectFlash','selectFire','selectRift','repair','cancel']},
  Vehicles:{icon:'CarFront',keys:['seat',...seatKeys,'brake','handbrake','engine','throttleUp','throttleDown']},
  Map:{icon:'MapPin',keys:['map','expandMap','ping','mapModifier','mapClear','mapZoomIn','mapZoomOut','mapReset']},
  Interface:{icon:'SlidersHorizontal',keys:['inventory','mute','scores','trainingHelper','bench','pause']},
  Spectate:{icon:'Eye',keys:['next','previous']}
}
// These actions read physical inputs directly, not the tap/double-tap recognizer.
const holds:Key[]=['focus','throttleUp','throttleDown','mapModifier']
const inherited:Partial<Record<Key,Key>>={focus:'sprint',throttleUp:'sprint',throttleDown:'walk'}
let page='Controls',group='Movement',query=''
let binding:{key:Key;n:number}|null=null
const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)')
function syncMotion(){
  document.documentElement.classList.toggle('reduceMotion',reduceMotion(controls.prefs.motion,motionQuery.matches))
}
motionQuery.addEventListener('change',syncMotion)
syncMotion()
export {save as saveSettings}
function save(){
  syncMotion()
  localStorage.setItem('controls',JSON.stringify(controls.prefs))
}
export function capture(code:string,modified:string,down:boolean){
  if(!binding)return false
  const {key,n}=binding
  const modifier=/^(Control|Shift|Alt)(Left|Right)$/.test(code)
  const seat=seatKeys.includes(key)
  if(!down||seat&&modifier)return true
  if(key==='mapModifier'&&!modifier&&!/^Meta(Left|Right)$/.test(code)){
    toast('Choose Alt, Shift, Ctrl or Meta')
    return true
  }
  if(mapKeyboardKeys.includes(key)&&/^(Mouse|Wheel)/.test(code)){
    toast('Choose a keyboard key')
    return true
  }
  if(holds.includes(key)&&code.startsWith('Wheel')){
    toast('Choose a key or mouse button to hold')
    return true
  }
  const list=assign(controls.prefs,key,n,seat?modified:code)
  binding=null
  if(list.length)toast(t('Binding moved from {0}',list.map(k=>t(controls.prefs.bind[k].label)).join(', ')))
  save()
  settings()
  return true
}
function gpuStatus(){
  // The lobby and match use different power preferences. Check the active canvas.
  const match=el('home').hidden
  const canvas=el<HTMLCanvasElement>(match?'arena':'pilot')
  const {kind,renderer}=graphicsInfo(canvas.getContext('webgl2'))
  const labels={hardware:'GPU renderer detected',software:'Software rendering (CPU)',unknown:'GPU use unknown',unavailable:'WebGL 2 unavailable'}
  return `<div id="gpuStatus" data-kind="${kind}">
    <div class="row">${t(match?'Match GPU':'Lobby GPU')}<strong>${t(labels[kind])}</strong></div>
    ${match?`<small>${t('3D buffer')}: ${canvas.width} × ${canvas.height}</small>`:''}
    ${renderer?`<small>${esc(renderer)}</small>`:''}</div>`
}

const aimLabels=['Separate','Tap ADS / Hold shoulder','Tap shoulder / Hold ADS']
const backupSlot='riftfall.beforeKeyboardPreset'
function keyboardBackup(){
  try{
    const raw=localStorage.getItem(backupSlot)
    if(raw)return parsePrefs(raw)
  }catch{/* An invalid or unavailable backup should not block normal rebinding. */}
}

function previewKeys(undo:boolean){
  const current=controls.prefs
  const target=undo?keyboardBackup():pubgKeyboardPreset(current)
  if(!target){toast('No key backup found');return}
  // Show the actual changes, including displaced custom bindings and secondary keys.
  const rows:string[]=[]
  function change(label:string,before:string,after:string){
    rows.push(`<tr><th scope="row">${esc(label)}</th><td>${esc(before)}</td><td>${esc(after)}</td></tr>`)
  }
  const aimLabel=(v:AimStyle)=>t(aimLabels[aimStyles.indexOf(v)])
  if(current.aimStyle!==target.aimStyle)change(t('Aim input'),aimLabel(current.aimStyle),aimLabel(target.aimStyle))
  const behavior=(v:Behavior)=>t(v==='double'?'Double tap':v)
  for(const k of keys){
    const a=current.bind[k],b=target.bind[k]
    const name=t(a.label)
    const fallback=inherited[k]
    const keyLabel=(p:typeof current,i:number)=>{
      const codes=p.bind[k].keys
      if(fallback&&!i&&!codes.some(Boolean))return t('Uses {0}',t(p.bind[fallback].label))
      return codes[i]?short(codes[i]):t('Unbound')
    }
    a.keys.forEach((code,i)=>{
      if(code!==b.keys[i])change(name+' · '+t(i?'Secondary':'Primary'),keyLabel(current,i),keyLabel(target,i))
    })
    if(a.behavior!==b.behavior){
      change(name+' · '+t('Behavior'),behavior(a.behavior),behavior(b.behavior))
    }
  }
  if(!rows.length){toast('No key changes');return}
  const panel=el('scroll')
  panel.innerHTML=`<section class="keyPreview">
    <h3 tabindex="-1">${t(undo?'Undo preset':'PUBG tutorial layout')}</h3>
    <p>${t(undo?'Restore all bindings and aim input from before the last preset. This replaces later key edits.':
      'Conflicting bindings will be cleared. Applying saves your current bindings and aim input for one undo.')}</p>
    <table><thead><tr><th>${t('Action')}</th><th>${t('Current')}</th><th>${t('After')}</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>
    <div><button data-do="cancelPreset">${t('Cancel')}</button>
      <button id="confirmKeys">${t(undo?'Restore bindings':'Apply preset')}</button></div>
  </section>`
  panel.scrollTop=0
  panel.querySelector('h3')!.focus({preventScroll:true})
  el('confirmKeys').onclick=()=>{
    const next={...current,bind:target.bind,aimStyle:target.aimStyle}
    // Store the backup before applying; a failed write must not change live controls.
    try{
      const previous=localStorage.getItem(backupSlot)
      if(!undo)localStorage.setItem(backupSlot,JSON.stringify({bind:current.bind,aimStyle:current.aimStyle}))
      try{localStorage.setItem('controls',JSON.stringify(next))}
      catch{
        if(!undo){
          if(previous===null)localStorage.removeItem(backupSlot)
          else localStorage.setItem(backupSlot,previous)
        }
        toast('Save failed')
        return
      }
    }catch{toast('Save failed');return}
    controls.prefs=next
    if(undo)try{localStorage.removeItem(backupSlot)}catch{/* Already saved. */}
    panel.scrollTop=0
    settings()
    toast(undo?'Bindings restored':'Key preset applied')
  }
}

export function settings(){
  binding=null
  const p=controls.prefs
  const scroll=el('scroll')?.scrollTop??0
  function slider(k:Range){
    const [name,min,max]=ranges[k]
    return `<label class="slide">${t(name)}<input type="range" data-range="${k}" min="${min}" max="${max}" value="${p.values[k]}"><output>${p.values[k]}</output></label>`
  }
  function toggle(k:Flag,name:string){
    return `<label class="row">${t(name)}<input data-flag="${k}" type="checkbox" ${p[k]?'checked':''}></label>`
  }
  const title=(name:string)=>`<h3>${t(name)}</h3>`
  const aim=title('Aim input')+choices('aimStyle',p.aimStyle,[...aimStyles],aimLabels)
  const categories=Object.entries(groups).map(([name,v])=>
    `<button data-do="group:${name}" aria-pressed="${!query.trim()&&name===group}">${icon(v.icon,18)}${t(name==='Movement'?'On foot':name)}</button>`).join('')
  function bindRow(k:Key){
    const b=p.bind[k],fallback=inherited[k]
    const fixed=holds.includes(k)?'hold':mapKeyboardKeys.includes(k)?'tap':''
    const modes=fixed?[fixed]:b.continuous?['hold','toggle','tap','double']:['tap','double']
    const hint=fallback&&!b.keys.some(Boolean)?t('Uses {0}',t(p.bind[fallback].label)):''
    return `<div class="bind row"><b>${t(b.label)}${hint?`<small>${hint}</small>`:''}</b>
      ${b.keys.map((v,n)=>`<button aria-label="${t(b.label)} ${t(n?'secondary':'primary')}" data-do="bind:${k}:${n}">${esc(short(v))}</button>`).join('')}
      <select data-rule="${k}" aria-label="${t(b.label)} ${t('behavior')}" ${fixed||k==='ads'&&p.aimStyle!=='separate'?'disabled':''}>
      ${modes.map(v=>`<option value="${v}" ${(fixed||b.behavior)===v?'selected':''}>${t(v==='double'?'Double tap':v)}</option>`).join('')}
      </select>${tool('reset:'+k,'RotateCcw',t('Reset {0}',t(b.label)))}</div>`
  }
  function binds(){
    const term=query.trim().toLowerCase()
    const matches=term?Object.values(groups).flatMap(g=>g.keys).filter(k=>{
      const b=p.bind[k]
      return [b.label,t(b.label),...b.keys.map(short)].some(label=>label.toLowerCase().includes(term))
    }):groups[group].keys
    if(!matches.length)return `<p>${t('No bindings found')}</p>`
    const preset=term?'':`<div class="keyPresets">
      <button data-do="previewPreset:apply">${t('PUBG tutorial layout')} ${icon('ChevronRight',16)}</button>
      ${keyboardBackup()?`<button data-do="previewPreset:undo">${icon('RotateCcw',15)} ${t('Undo preset')}</button>`:''}
    </div>`
    return preset+(!term&&group==='Combat'?aim:'')+
      `<div class="bind row keyHeader"><b>${t('Action')}</b><span>${t('Primary')}</span><span>${t('Secondary')}</span><span>${t('Behavior')}</span><i></i></div>`+
      matches.map(bindRow).join('')
  }
  const body=page==='Controls'?binds():
    page==='Sensitivity'?title('Mouse')+'<details class="turnCalibration" id="calibrateTurn"></details>'+toggle('invertX','Invert horizontal')+toggle('invertY','Invert vertical')+
      (['general','vertical','shoulder','ads'] as Range[]).map(slider).join('')+title('Optics')+
      (['zoom2','zoom3','zoom4','zoom6','zoom8'] as Range[]).map(slider).join(''):
    page==='Graphics'?title('Performance')+gpuStatus()+
      `<label class="row">${t('Match frame rate limit')}<select data-frame-limit>${frameLimits.map(f=>
        `<option value="${f}"${p.frameLimit===f?' selected':''}>${f} FPS</option>`).join('')}</select></label>`+
      toggle('showFps','Show FPS in matches')+
      `<label class="row">${t('Decorative motion')}<select data-motion>${motionModes.map((mode,i)=>
        `<option value="${mode}"${p.motion===mode?' selected':''}>${t(['Use system setting','Reduced','Full motion'][i])}</option>`).join('')}</select></label>`+
      toggle('adaptiveResolution','Dynamic resolution')+
      `<small class="graphicsNote">${t('Lowers 3D resolution during sustained frame drops. The resolution slider sets the ceiling.')}</small>`+
      title('Quality preset')+choices('quality',p.quality,['low','medium','high'])+
      `<label>${t('Shadow quality')}</label>`+choices('shadow',p.shadows,[...shadowLevels])+slider('scale')+slider('distance')+
      title('Field of view')+slider('fpp')+slider('tpp')+
      title('Third-person camera')+choices('cameraSide',p.cameraSide,[...cameraSides],['Follow lean','Right shoulder','Left shoulder','Last peek shoulder','Last aim shoulder'])+
      title('Effects')+toggle('aa','Anti-aliasing')+toggle('post','Post-processing'):
    page==='Gameplay'?title('Items')+toggle('autoPickup','Auto pickup')+
      title('Interface')+
      toggle('showCompass','Compass')+toggle('showFeed','Elimination feed')+toggle('showMap','Minimap'):
    title('Audio')+slider('volume')+slider('effectsVolume')+slider('ambientVolume')+
      (el('home').hidden?'':`<button type="button" data-do="footstepClinic">${t('Footstep listening test')}</button>`)
  const search=page==='Controls'?`<input type="search" id="keySearch" value="${esc(query)}" autocomplete="off" placeholder="${t('Find action or key')}" aria-label="${t('Find action or key')}">`:''
  modal('Settings',`<div class="settingsTabs">${choices('tab',page,tabs,['Graphics','Audio','Sensitivity','Key Bindings','Gameplay'])}</div>
    <div class="settingsBody">${page==='Controls'?`<div class="keyGroups">${categories}</div>`:''}
      <div id="scroll">${body}</div>
    </div>
    <div class="row settingsFooter">${tool('import','Upload','Import settings')}${tool('export','Download','Export settings')}<span class="spacer"></span><button data-do="resetAll">${t('Reset all')}</button><button data-do="close">${t('Done')}</button></div>`,true,search+languagePicker())
  const field=el<HTMLInputElement>('keySearch')
  if(field){
    field.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'&&!field.value)field.blur()}
    field.onkeyup=e=>e.stopPropagation()
    field.oninput=()=>{
      query=field.value
      el('scroll').innerHTML=binds()
      el('scroll').scrollTop=0
      field.closest('.modal')!.querySelectorAll<HTMLElement>('.keyGroups button').forEach(b=>
        b.setAttribute('aria-pressed',String(!query.trim()&&b.dataset.do==='group:'+group)))
    }
  }
  el('scroll').scrollTop=scroll
  document.querySelector('.keyGroups [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  const refreshTurn=page==='Sensitivity'?mountCalibration(el<HTMLDetailsElement>('calibrateTurn'),controls,save):undefined
  el('scroll').oninput=e=>{
    const input=e.target as HTMLInputElement
    const {range,flag,rule}=input.dataset
    if(range){
      p.values[range as Range]=input.valueAsNumber
      input.nextElementSibling!.textContent=input.value
    }
    if('frameLimit' in input.dataset){
      const limit=Number(input.value)
      if(isFrameLimit(limit))p.frameLimit=limit
    }
    if('motion' in input.dataset){
      const mode=motionModes.find(mode=>mode===input.value)
      if(mode)p.motion=mode
    }
    if(flag)Object.assign(p,{[flag]:input.checked})
    if(rule)p.bind[rule as Key].behavior=input.value as Behavior
    if(range||flag)refreshTurn?.()
    save()
  }
}
export function settingsAction(act:string,arg:string,n:string,button:HTMLElement){
  const p=controls.prefs
  switch(act){
    case 'settings':query='';settings();return
    case 'tab': query='';page=arg; el('scroll').scrollTop=0;settings();return
    case 'group':query='';group=arg;el('scroll').scrollTop=0;settings();return
    case 'previewPreset':previewKeys(arg==='undo');return
    case 'cancelPreset':el('scroll').scrollTop=0;settings();return
    case 'footstepClinic':if(!el('home').hidden)openFootstepClinic(p.values.volume*p.values.effectsVolume/10000);return
    case 'cameraSide':p.cameraSide=arg as typeof p.cameraSide;break
    case 'aimStyle':p.aimStyle=arg as AimStyle;break
    case 'quality':
      p.quality=arg as typeof p.quality
      p.values.scale=arg==='low'?65:100
      p.values.distance=arg==='low'?200:arg==='medium'?450:720
      p.shadows=p.quality==='low'?'off':p.quality
      p.aa=p.post=arg!=='low'
      break
    case 'shadow':p.shadows=arg as typeof p.shadows;break
    case 'bind':{
      binding={key:arg as Key,n:+n}
      const hint=arg==='mapModifier'?'Choose Alt, Shift, Ctrl or Meta':mapKeyboardKeys.includes(binding.key)?'Choose a keyboard key':'Press a key or mouse button'
      const footer=document.querySelector<HTMLElement>('.settingsFooter')!
      footer.innerHTML=`<span role="status">${t(hint)}</span>
        <button data-unbind="clear" data-do="unbind">${t('Clear binding')}</button>
        <button data-unbind="cancel" data-do="cancelBind">${t('Cancel')}</button>`
      button.textContent='...'
      button.focus({preventScroll:true})
      button.setAttribute('aria-pressed','true')
      return
    }
    case 'cancelBind':settings();return
    case 'unbind':
      if(!binding)return
      assign(p,binding.key,binding.n,'')
      break
    case 'reset':{
      const k=arg as Key, rule=defaults()[k]
      if(k==='ads')p.aimStyle=defaultAim
      p.bind[k].behavior=rule.behavior
      rule.keys.forEach((c,i)=>assign(p,k,i,c))
      break
    }
    case 'resetAll':controls.prefs=preferences();break
    case 'export':{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}))
      a.download='riftfall-settings.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
      return
    }
    case 'import':{
      const input=document.createElement('input')
      input.type='file'
      input.accept='.json'
      input.onchange=async()=>{
        try{
          controls.prefs=parsePrefs(await input.files![0].text())
          save()
          settings()
        }catch{toast('Invalid settings file')}
      }
      input.click()
      return
    }
    default:return
  }
  save()
  settings()
}
