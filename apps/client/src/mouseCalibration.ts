import {maxZoom,type Player} from '@rift/game'
import {Controls,ranges,type Prefs} from './controls.js'
import {t} from './i18n.js'

const modes=['general','shoulder','ads'] as const
type Mode=typeof modes[number]
type Lens={zoom:number;player?:Player}

// Use the actual input path on an isolated controller, never the live camera.
// look() integrates horizontal deltas linearly without wrapping at 2π.
function gain(prefs:Prefs,mode:Mode,lens:Lens){
  const sample=new Controls(prefs)
  sample.player=()=>lens.player
  if(mode!=='general')sample.active.add(mode)
  sample.look(1,0,lens.zoom)
  return Math.abs(sample.yaw)*180/Math.PI
}

export function turnPreview(prefs:Prefs,mode:Mode,lens:Lens,net:number,path:number){
  const [name,lo,hi]=ranges[mode]
  const current=prefs.values[mode],distance=Math.abs(net)
  const valid=Number.isFinite(path)&&distance>0&&path>=distance&&distance>=.9*path
  const target=valid?Math.round(current*360/(distance*gain(prefs,mode,lens))):current
  const next=Math.min(hi,Math.max(lo,target))
  const proposed={...prefs,values:{...prefs.values,[mode]:next}}
  const rows=modes.map(key=>{
    const rate=gain(prefs,key,lens)
    return {key,units:Math.round(360/rate),angle:rate*distance,after:gain(proposed,key,lens)*distance}
  })
  return {name,current,next,valid,rows,limit:target>hi?'longer':target<lo?'shorter':null}
}

export function mountCalibration(panel:HTMLDetailsElement,controls:Controls,save:()=>void){
  const p=controls.prefs,actor=controls.player()
  // Snapshot current zoom and lens separately: a reduced 6× is not a 3×.
  const equipped=actor?{zoom:actor.zoom,player:{...actor,focus:undefined}}:undefined
  let mode:Mode='general',net=0,path=0,tracking=false
  const label=(k:Mode)=>t(ranges[k][0])
  panel.innerHTML=`<summary>${t('360° mouse calibration')}</summary>
    <small>${t('Choose a view. Start, move the mouse sideways the distance you want for one turn, then click to finish. Esc cancels.')}</small>
    <div class="turnModes">${modes.map(k=>`<button type="button" data-turn="${k}" aria-pressed="${k===mode}">
      ${label(k)}<strong>0°</strong><small></small></button>`).join('')}</div>
    <div class="turnTools"><button type="button" data-start>${t('Start sweep')}</button>
      <label>${t('ADS zoom')} <select>${equipped?`<option value="live">${t('Equipped')} · ${equipped.zoom}×</option>`:''}
      ${[maxZoom(),1.6,2,3,4,6,8].map(v=>`<option value="${v}">${v}×</option>`).join('')}</select></label>
    </div>
    <small>${t('Horizontal input units, not DPI or cm. ADS without focus. General scales all three views.')}</small>
    <div class="turnTools"><span role="status"></span><button type="button" data-apply disabled>${t('Apply calibration')}</button></div>`
  const cards=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-turn]'))
  const start=panel.querySelector<HTMLButtonElement>('[data-start]')!
  const apply=panel.querySelector<HTMLButtonElement>('[data-apply]')!
  const select=panel.querySelector('select')!,status=panel.querySelector<HTMLElement>('[role=status]')!
  const preview=()=>turnPreview(p,mode,select.value==='live'&&equipped?equipped:{zoom:+select.value},net,path)
  function refresh(note=''){
    const result=preview()
    const canPreview=!tracking&&result.valid&&!result.limit
    for(const [i,card] of cards.entries()){
      const {key,angle,after,units}=result.rows[i]
      card.setAttribute('aria-pressed',String(key===mode))
      card.querySelector('strong')!.textContent=angle.toFixed(1)+'°'+
        (canPreview&&Math.abs(angle-after)>.05?' → '+after.toFixed(1)+'°':'')
      card.querySelector('small')!.textContent=t('{0} units / turn',units)
    }
    select.disabled=tracking
    start.textContent=t(tracking?'Click to finish':'Start sweep')
    apply.disabled=!canPreview||result.current===result.next
    status.textContent=note||t(tracking?'Move in one direction. Click to finish.':
      !path?'No changes until you apply.':!result.valid?'Repeat in one direction.':
      result.limit==='longer'?'Above the limit. Try a longer sweep.':
      result.limit==='shorter'?'Below the limit. Try a shorter sweep.':
      '{0}: {1} → {2}',t(result.name),result.current,result.next)
  }
  // Local preview controls must not trigger the settings form's autosave.
  select.oninput=e=>{e.stopPropagation();refresh()}
  cards.forEach((card,i)=>card.onclick=()=>{mode=modes[i];refresh()})
  apply.onclick=()=>{
    if(apply.disabled||tracking||controls.prefs!==p)return
    const result=preview()
    if(!result.valid||result.limit)return
    p.values[mode]=result.next
    save()
    const slider=panel.parentElement!.querySelector<HTMLInputElement>(`[data-range="${mode}"]`)!
    slider.value=String(result.next)
    slider.nextElementSibling!.textContent=slider.value
    refresh(t('Applied {0}: {1}',label(mode),result.next))
  }

  start.onclick=e=>{
    if(tracking)return
    tracking=true
    net=path=0
    const session=new AbortController(),opts={capture:true,signal:session.signal}
    const owns=()=>document.pointerLockElement===start
    let frame=0
    function finish(reason=''){
      if(session.signal.aborted)return
      session.abort()
      cancelAnimationFrame(frame)
      tracking=false
      if(owns())document.exitPointerLock()
      if(reason)net=path=0
      refresh(reason)
    }
    const cancel=()=>finish(t('Sweep cancelled.'))
    const rejected=()=>finish(t('Mouse lock unavailable. Allow pointer lock and try again.'))
    document.addEventListener('pointerlockchange',()=>{
      if(!owns()||!panel.open||!panel.isConnected)cancel()
      else refresh()
    },opts)
    document.addEventListener('pointerlockerror',rejected,opts)
    window.addEventListener('blur',cancel,opts)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},opts)
    window.addEventListener('keydown',ev=>{
      ev.stopImmediatePropagation()
      if(ev.code==='Escape')cancel()
      else if((ev.code==='Space'||ev.code==='Enter')&&owns()&&!ev.repeat){ev.preventDefault();finish()}
    },opts)
    window.addEventListener('mousemove',ev=>{
      if(!owns())return
      const {movementX:x,movementY:y}=ev
      // Ignore Chromium's occasional recenter warp just as match input does.
      if(!x||Math.abs(x)+Math.abs(y)>24&&
        ((x===-e.clientX&&y===-e.clientY)||(x===-ev.clientX&&y===-ev.clientY)))return
      net+=x
      path+=Math.abs(x)
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh()})
    },opts)
    window.addEventListener('click',ev=>{
      ev.preventDefault()
      ev.stopImmediatePropagation()
      if(owns())finish()
      else cancel()
    },opts)
    refresh(t('Waiting for mouse lock…'))
    try{start.requestPointerLock()?.catch(rejected)}catch{rejected()}
  }
  refresh()
  return refresh
}
