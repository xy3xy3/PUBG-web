import {mapId,mapNames,sandboxCounts,sandboxFlying,sandboxLift,setSandboxFlight,spawnSandbox,
  clearSandboxSpawns,SANDBOX_LIMITS,type Input,type State} from '@rift/game'
import type {Network} from './network.js'
import {t} from './i18n.js'
import {el,esc,icon,modal,toast,type Icon} from './ui.js'
import {short} from './controls.js'
import {itemArt} from './itemArt.js'
import {sandboxOptions,sandboxTabs,spawnKind,type SandboxTab} from './sandboxCatalog.js'
import './sandbox.css'

// Keep the sandbox launch separate from the saved lobby and matchmaking options.
export function sandboxMaps(key:string|undefined,touch:boolean,room:boolean){
  modal('Sandbox',`<div class="sandboxMaps">
    <strong>${t('Free exploration · No zones or career stats')}</strong>
    <div id="sandboxLaunch" role="group" aria-label="${t('Connection')}">
      <button data-sandbox-launch="local">${icon('Gamepad2')}${t('Play solo')}</button>
      <button data-sandbox-launch="online">${icon('Lock')}${t('Create sandbox room')}</button>
    </div>
    <p id="sandboxDescription" role="status"></p>
    <div class="sandboxIslands">${(['br','sanhok'] as const).map(id=>`<button data-do="sandboxMap:${id}" style="--photo:url('/lobby/${id}.jpg')">
      <span>${t(mapNames[id])}</span>${icon('ChevronsRight')}</button>`).join('')}</div>
    <small>${touch?icon('SlidersHorizontal',16):`<kbd>${esc(key?short(key):'Esc')}</kbd>`}
      ${t(touch||key?'Open the sandbox panel in game':'Open the sandbox panel from Pause')}</small>
    </div>`)
  const select=(online:boolean)=>{
    const launch=el('sandboxLaunch')
    launch.dataset.mode=online?'online':'local'
    for(const b of launch.querySelectorAll<HTMLButtonElement>('button')){
      b.setAttribute('aria-pressed',String(b.dataset.sandboxLaunch===launch.dataset.mode))
      b.onclick=()=>select(b.dataset.sandboxLaunch==='online')
    }
    el('sandboxDescription').textContent=t(online?'Private server room for up to four players. Everyone can fly. Only the host can spawn or clear.':
      'Choose an island to explore. Fly freely or spawn vehicles, supplies and NPCs.')
  }
  select(room)
}

const symbols:Record<SandboxTab,Icon>={vehicle:'CarFront',weapon:'Crosshair',item:'Package',npc:'Bot'}
const vehicleSymbols:Record<string,Icon>={boat:'Navigation',glider:'Plane',motorcycle:'CircleDot'}
const tabs=Object.keys(sandboxTabs) as SandboxTab[]

// Online actions are requests, never mutations of a snapshot. Keyboard and touch each hold
// their own lift direction, so releasing one input can't cancel another.
export class SandboxControls{
  private tab:SandboxTab='vehicle'
  private held=new Map<string,number>()
  private touch=!!el('touchMenu')
  private refreshPanel? :()=>void
  private wasFlying=false
  private lift=0
  constructor(private state:State,private active:()=>boolean,private net?:Network){
    if(!this.touch)return
    el('touchMenu').insertAdjacentHTML('beforeend',`<button data-do="sandboxPanel" aria-label="${t('Sandbox panel')}">${icon('SlidersHorizontal')}</button>`)
    for(const direction of [1,-1]){
      el('touchAction').insertAdjacentHTML('beforeend',`<button data-lift="${direction}" aria-label="${t(direction>0?'Ascend':'Descend')}">${icon('ChevronDown')}</button>`)
      const b=el('touchAction').lastElementChild as HTMLButtonElement
      b.onpointerdown=e=>{
        if(!this.active()||!this.flying||e.button!==0)return
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        this.hold('touch:'+e.pointerId,direction)
      }
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>this.hold('touch:'+e.pointerId,0)
    }
  }
  get flying(){return this.net?!!this.net.state?.sandbox?.flying.includes(this.net.id):sandboxFlying(this.state)}
  private get host(){return !this.net||this.net.room?.host===this.net.id}
  private get counts(){return this.net?.state?.sandbox?.counts??sandboxCounts(this.state)}
  addLift(input:Input){
    if(!this.flying)return
    input.brake=this.lift>0
    input.dive=this.lift<0
  }
  private hold(code:string,direction:number){
    if(direction)this.held.set(code,direction)
    else if(!this.held.delete(code))return
    const directions=[...this.held.values()]
    this.lift=Number(directions.includes(1))-Number(directions.includes(-1))
    if(!this.net)sandboxLift(this.state,this.lift)
  }
  key(code:string,down:boolean){
    const direction=code==='Space'?1:['KeyC','ControlLeft','ControlRight'].includes(code)?-1:0
    if(!direction||!this.flying)return false
    this.hold(code,down?direction:0)
    return true
  }
  clear(){
    this.held.clear()
    this.lift=0
    if(!this.net)sandboxLift(this.state,0)
  }
  sync(open:boolean){
    const flying=this.flying
    if(flying!==this.wasFlying){
      this.wasFlying=flying
      if(!flying)this.clear()
      if(this.touch)el('touchPad').classList.toggle('sandboxFlying',flying)
    }
    if(open)this.refreshPanel?.()
    else this.refreshPanel=undefined
  }
  translate(){
    if(!this.touch)return
    for(const b of el('touchPad').querySelectorAll<HTMLButtonElement>('[data-lift]'))
      b.setAttribute('aria-label',t(b.dataset.lift==='1'?'Ascend':'Descend'))
    el('touchMenu').querySelector('[data-do=sandboxPanel]')!.setAttribute('aria-label',t('Sandbox panel'))
  }

  open(resume:()=>void){
    const s=this.state,host=this.host,flying=this.flying
    modal('Sandbox panel',`<div id="sandboxTools">
      <button id="sandboxFlight" aria-pressed="${this.flying}">${icon('Plane',21)}
        <strong>${t(this.flying?'Land here':'Free flight')}</strong>
        <small>${t(this.touch?'Hold the arrows to change altitude':'Space ↑ · C / Ctrl ↓ · Shift to accelerate')}</small></button>
      ${host?`<div class="sandboxFilters">
        <div role="group" aria-label="${t('Spawn category')}">
          ${tabs.map(tab=>`<button data-spawn-tab="${tab}">${icon(symbols[tab],17)}${t(sandboxTabs[tab])}</button>`).join('')}
        </div>
        <input id="sandboxSearch" type="search" autocomplete="off" maxlength="64" aria-label="${t('Search this category')}" placeholder="${t('Search this category')}">
      </div>
      <div class="sandboxMeta"><span id="sandboxHint"></span><output id="sandboxCount"></output></div>
      <div id="sandboxList"></div>
      <div class="sandboxFooter">
        <button id="sandboxClear">${icon('RotateCcw',16)}${t('Clear spawns')}</button>
        <small id="sandboxFeedback" role="status"></small>
      </div>`:`<p id="sandboxFeedback" role="status">${t('Only the host can spawn or clear. You can fly freely.')}</p>`}
    </div>`,true,`<small class="sandboxLabel">${icon('MapPin',16)} ${t(mapNames[mapId(s.config)])}</small>`)
    const feedback=el('sandboxFeedback')
    el('sandboxFlight').onclick=()=>{
      if(this.net)this.net.sandbox({op:'flight',enabled:!flying})
      else if(!setSandboxFlight(s,!flying)){
        feedback.textContent=t(flying?'No safe landing here. Try open ground.':'Exit the vehicle or finish your action first.')
        return
      }
      resume()
    }
    el('sandboxFlight').focus({preventScroll:true})
    let last=this.counts
    if(this.net)this.refreshPanel=()=>{
      if(this.host!==host||this.flying!==flying){this.open(resume);return}
      if(!host)return
      const current=this.counts
      if(last.npc!==current.npc||last.weapon!==current.weapon||last.vehicle!==current.vehicle)render()
    }
    if(!host)return
    const box=el<HTMLInputElement>('sandboxSearch'),list=el('sandboxList')
    const clear=el<HTMLButtonElement>('sandboxClear')
    const render=()=>{
      const counts=last=this.counts,kind=spawnKind(this.tab),max=SANDBOX_LIMITS[kind]
      clear.disabled=!Object.values(counts).some(Boolean)&&!(this.net?.state??s).players.some(p=>p.bot&&!p.alive)
      el('sandboxCount').textContent=counts[kind]+' / '+max
      const hint=this.tab==='npc'?'Choose a difficulty to spawn one NPC.':
        this.tab==='vehicle'?'Choose a vehicle. Boats need open water.':'Choose a drop. Weapons and supplies share a limit.'
      el('sandboxHint').textContent=t(counts[kind]>=max?'Limit reached. Clear spawns to add more.':hint)
      const entries=sandboxOptions(this.tab,box.value)
      list.innerHTML=entries.map(({request:{id,kind},label,detail})=>{
        const art=kind==='weapon'||id==='raft'||id==='bike'?itemArt(id):
          icon(kind==='npc'?'Bot':vehicleSymbols[id]??'CarFront',26)
        return `<button data-spawn-id="${esc(id)}" ${counts[kind]>=SANDBOX_LIMITS[kind]?'disabled':''}>
          ${art}<span>${esc(label)}<small>${esc(detail)}</small></span>${icon('Plus',16)}</button>`
      }).join('')||`<span role="status">${t('No matching entries')}</span>`
      list.scrollTop=0
      entries.forEach(({request,label},i)=>{
        const b=list.children[i] as HTMLButtonElement
        b.onclick=()=>{
          if(this.net){this.net.sandbox({op:'spawn',request});resume();return}
          if(!spawnSandbox(s,request)){
            const water=request.kind==='vehicle'&&(request.id==='boat'||request.id==='raft')
            feedback.textContent=t(water?'Move closer to open water.':'No room here. Move to an open area.')
            return
          }
          resume()
          toast(t('Spawned nearby: {0}',label))
        }
      })
    }
    const filters=el('sandboxTools').querySelectorAll('button[data-spawn-tab]')
    const select=(tab:SandboxTab)=>{
      this.tab=tab
      box.value=''
      for(const b of filters)b.setAttribute('aria-pressed',String(b.getAttribute('data-spawn-tab')===tab))
      feedback.textContent=t('Keeps map objects and vehicles with people or cargo.')
      render()
    }
    filters.forEach((b,i)=>{(b as HTMLButtonElement).onclick=()=>select(tabs[i])})
    box.oninput=render
    box.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing&&list.children.length===1)
        list.querySelector('button')?.click()
    }
    clear.onclick=()=>{
      if(this.net)this.net.sandbox({op:'clear'})
      else clearSandboxSpawns(s)
      feedback.textContent=t('Keeps map objects and vehicles with people or cargo.')
      render()
    }
    select(this.tab)
  }
}
