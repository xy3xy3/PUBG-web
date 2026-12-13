import {assign, aimStyles, cameraSides, Controls, defaultAim, defaults, seatKeys, parsePrefs, preferences, ranges, short, shadowLevels, type AimStyle, type Flag, type Key, type Behavior,type Range} from './controls.js'
import {el, esc, modal, choices, tool, toast, languagePicker,icon,type Icon} from './ui.js'
import {graphicsInfo} from './diagnostics.js'
import {t} from './i18n.js'
import './settings.css'

function load(){
  try{return parsePrefs(localStorage.getItem('controls')!,true)}catch{return preferences()}
}
export const controls=new Controls(load())
const tabs=['Graphics','Audio','Sensitivity','Controls','Gameplay']
const groups:Record<string,{icon:Icon;keys:Key[]}>={
  Movement:{icon:'Navigation',keys:['forward','back','left','right','sprint','walk','jump','vault','crouch','prone','leanL','leanR','dive','free','pov']},
  Combat:{icon:'Crosshair',keys:['fire','ads','shoulder','reload','mode','zoomIn','zoomOut','holster','slot1','slot2','slot3','slot4']},
  Items:{icon:'Backpack',keys:['interact','healWheel','heal','boost','slot5','cycle','toss','cancel']},
  Vehicles:{icon:'CarFront',keys:['seat',...seatKeys,'brake','handbrake']},
  Interface:{icon:'SlidersHorizontal',keys:['inventory','map','scores','bench','pause']},
  Spectate:{icon:'Eye',keys:['next','previous']}
}
let page='Controls',group='Movement'
let binding:{key:Key;n:number}|null=null
const save=()=>localStorage.setItem('controls',JSON.stringify(controls.prefs))
export function capture(code:string,modified:string,down:boolean){
  if(!binding)return false
  const {key,n}=binding
  const modifier=/^(Control|Shift|Alt)(Left|Right)$/.test(code)
  const seat=seatKeys.includes(key)
  if(!down||seat&&modifier)return true
  const clear=code==='Delete'||code==='Escape'||code==='Backspace'
  const list=assign(controls.prefs,key,n,clear?'':seat?modified:code)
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
    ${renderer?`<small>${esc(renderer)}</small>`:''}</div>`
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
  const binds=()=>`<div class="bind row keyHeader"><b>${t('Action')}</b><span>${t('Primary')}</span><span>${t('Secondary')}</span><span>${t('Behavior')}</span><i></i></div>`+
    groups[group].keys.map(k=>{
      const b=p.bind[k]
      return `<div class="bind row"><b>${t(b.label)}</b>
        ${b.keys.map((v,n)=>`<button aria-label="${t(b.label)} ${t(n?'secondary':'primary')}" data-do="bind:${k}:${n}">${short(v)}</button>`).join('')}
        <select data-rule="${k}" aria-label="${t(b.label)} ${t('behavior')}" ${k==='ads'&&p.aimStyle!=='separate'?'disabled':''}>
        ${(b.continuous?['hold','toggle','tap','double']:['tap','double']).map(v=>`<option value="${v}" ${b.behavior===v?'selected':''}>${t(v==='double'?'Double tap':v)}</option>`).join('')}
        </select>${tool('reset:'+k,'RotateCcw',t('Reset {0}',t(b.label)))}</div>`
    }).join('')
  const title=(name:string)=>`<h3>${t(name)}</h3>`
  const aim=title('Aim input')+choices('aimStyle',p.aimStyle,[...aimStyles],['Separate','Tap ADS / Hold shoulder','Tap shoulder / Hold ADS'])
  const categories=Object.entries(groups).map(([name,v])=>
    `<button data-do="group:${name}" aria-pressed="${name===group}">${icon(v.icon,18)}${t(name==='Movement'?'On foot':name)}</button>`).join('')
  const body=page==='Controls'?(group==='Combat'?aim:'')+binds():
    page==='Sensitivity'?title('Mouse')+toggle('invertX','Invert horizontal')+toggle('invertY','Invert vertical')+
      (['general','vertical','shoulder','ads'] as Range[]).map(slider).join('')+title('Optics')+
      (['zoom2','zoom3','zoom4','zoom5','zoom6'] as Range[]).map(slider).join(''):
    page==='Graphics'?title('Performance')+gpuStatus()+toggle('showFps','Show FPS in matches')+
      title('Quality preset')+choices('quality',p.quality,['low','medium','high'])+
      `<label>${t('Shadow quality')}</label>`+choices('shadow',p.shadows,[...shadowLevels])+slider('scale')+slider('distance')+
      title('Field of view')+slider('fpp')+slider('tpp')+
      title('Third-person camera')+choices('cameraSide',p.cameraSide,[...cameraSides],['Follow lean','Right shoulder','Left shoulder'])+
      title('Effects')+toggle('aa','Anti-aliasing')+toggle('post','Post-processing'):
    page==='Gameplay'?title('Items')+toggle('autoPickup','Auto pickup')+
      (el('home').hidden?'':`<button data-do="armory">${icon('Backpack',18)} ${t('Starting supplies')} · ${t('Medicines')} ${icon('ChevronRight',16)}</button>`)+
      title('Interface')+
      toggle('showCompass','Compass')+toggle('showFeed','Elimination feed')+toggle('showMap','Minimap'):
    title('Audio')+slider('volume')+slider('effectsVolume')+slider('ambientVolume')
  modal('Settings',`<div class="settingsTabs">${choices('tab',page,tabs,['Graphics','Audio','Sensitivity','Key Bindings','Gameplay'])}</div>
    <div class="settingsBody">${page==='Controls'?`<div class="keyGroups">${categories}</div>`:''}
      <div id="scroll">${body}</div>
    </div>
    <div class="row settingsFooter">${tool('import','Upload','Import settings')}${tool('export','Download','Export settings')}<span class="spacer"></span><button data-do="resetAll">${t('Reset all')}</button><button data-do="close">${t('Done')}</button></div>`,true,languagePicker())
  el('scroll').scrollTop=scroll
  document.querySelector('.keyGroups [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  el('scroll').oninput=e=>{
    const input=e.target as HTMLInputElement
    const {range,flag,rule}=input.dataset
    if(range){
      p.values[range as Range]=input.valueAsNumber
      input.nextElementSibling!.textContent=input.value
    }
    if(flag)Object.assign(p,{[flag]:input.checked})
    if(rule)p.bind[rule as Key].behavior=input.value as Behavior
    save()
  }
}
export function settingsAction(act:string,arg:string,n:string,button:HTMLElement){
  const p=controls.prefs
  switch(act){
    case 'settings':settings();return
    case 'tab': page=arg; el('scroll').scrollTop=0;break
    case 'group':group=arg;el('scroll').scrollTop=0;break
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
    case 'bind':
      binding={key:arg as Key,n:+n}
      button.textContent='...'
      button.setAttribute('aria-pressed','true')
      return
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
