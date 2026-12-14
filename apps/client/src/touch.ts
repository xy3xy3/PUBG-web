import './touch.css'
import {flightLookAvailable} from './aerialCamera.js'
import {el,icon,type Icon} from './ui.js'
import {t} from './i18n.js'
import {controls} from './settings.js'
import {fullscreenTool} from './fullscreen.js'
import {holdMs,type Key} from './controls.js'
import {thumbstick,touchMode} from './mobileInput.js'
import type {Player} from '@rift/game'

// Original pose marks are readable in either language without key labels.
const poses={
  jump:'<circle cx="13" cy="4" r="2"/><path d="m5 5 4 4 5-2 5-4m-6 5-2 6-6 1 3 6m4-8 5 2 3 5"/>',
  crouch:'<circle cx="16" cy="5" r="2"/><path d="m5 13 6-5 5 4 5-1M11 8l-4 7 8 1 2 5M7 15l3 5H4"/>',
  prone:'<circle cx="17" cy="10" r="2"/><path d="m2 13 5-1 5 2 3-1 4 2 3-2M2 17h20"/>',
  fire:'<path d="m9 12 3-3 3 3-3 3zM3 9V5l6-2m6 0 6 2v4M3 15v4l6 2m6 0 6-2v-4"/>'
}
function glyph(k:keyof typeof poses){
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${poses[k]}</svg>`
}
export function touch(canvas:HTMLCanvasElement,player:()=>Player|undefined,training=false){
  if(!touchMode())return
  const button=(key:Key,img:Icon|keyof typeof poses,label?:string)=>
    `<button data-touch="${key}" aria-label="${t(label??controls.prefs.bind[key].label)}">${img in poses?glyph(img as keyof typeof poses):icon(img as Icon,20)}</button>`
  el('hud').insertAdjacentHTML('beforeend',`
    <div id="touchPad">
      <div id="touchMenu">${button('pause','CirclePause')}${fullscreenTool()}${button('map','MapPin')}${training?button('trainingHelper','Package'):''}</div>
      <div id="stick" aria-label="${t('Move')}"><span>${icon('ChevronsRight')}</span><i></i></div>
      <div id="touchAction">
        ${button('fire','fire')}${button('ads','Crosshair')}${button('free','Eye')}${button('interact','Check')}
        ${button('jump','jump')}${button('crouch','crouch')}${button('prone','prone')}
        ${button('reload','RotateCcw')}${button('dive','ChevronDown')}
        ${button('sprint','Plus','Increase throttle')}${button('walk','Minus','Decrease throttle')}
        ${button('seat','Users')}${button('brake','CirclePause')}${button('handbrake','CircleParking')}${button('engine','Power')}
      </div>
      <div id="touchQuick">${button('inventory','Backpack')}${button('heal','HeartPulse','Tap to heal · Hold for wheel')}${button('cycle','Bomb')}</div>
      <div id="touchAssist">${button('fire','fire')}${button('pov','Eye')}</div>
    </div>`)
  const pad=el('touchPad')
  const resets:(()=>void)[]=[]
  // One owner per control. Keep tracking a drag outside the safe area until release.
  function track(target:HTMLElement,handlers:{
    start?:(e:PointerEvent)=>void
    move?:(e:PointerEvent,x:number,y:number)=>void
    end?:(cancelled:boolean)=>void
  }){
    let id:number|undefined,x=0,y=0
    function release(cancelled:boolean){
      if(id===undefined)return
      const pointer=id
      id=undefined
      if(target!==canvas)target.classList.remove('pressed')
      if(target.hasPointerCapture(pointer))target.releasePointerCapture(pointer)
      handlers.end?.(cancelled)
    }
    target.onpointerdown=e=>{
      if(e.button!==0||target===canvas&&e.pointerType==='mouse'||!player())return
      e.preventDefault()
      if(id!==undefined)return
      if(target===canvas){
        const rect=pad.getBoundingClientRect()
        if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return
      }
      target.setPointerCapture(e.pointerId)
      id=e.pointerId
      if(target!==canvas)target.classList.add('pressed')
      x=e.clientX
      y=e.clientY
      handlers.start?.(e)
    }
    target.onpointermove=e=>{
      if(e.pointerId!==id)return
      handlers.move?.(e,e.clientX-x,e.clientY-y)
      x=e.clientX
      y=e.clientY
    }
    target.onpointerup=e=>{if(e.pointerId===id)release(false)}
    target.onpointercancel=target.onlostpointercapture=e=>{if(e.pointerId===id)release(true)}
    resets.push(()=>release(true))
  }
  const stick=el('stick')
  const knob=stick.querySelector('i')!
  const move=(e:PointerEvent)=>{
    const rect=stick.getBoundingClientRect()
    const x=e.clientX-rect.x-rect.width/2,y=e.clientY-rect.y-rect.height/2
    const input=thumbstick(x,y,rect.width)
    controls.stick={x:input.x,z:input.z}
    if(!controls.piloting)controls.route('touch:sprint',input.sprint)
    stick.classList.toggle('sprinting',!controls.piloting&&input.sprint)
    knob.style.transform='translate('+input.limit*input.x+'px,'+-input.limit*input.z+'px)'
  }
  track(stick,{start:move,move,end:cancelled=>{
    if(!controls.piloting){
      if(cancelled)controls.cancelTouch('sprint')
      else controls.route('touch:sprint',false)
    }
    controls.stick={x:0,z:0}
    stick.classList.remove('sprinting')
    knob.style.transform=''
  }})
  function look(dx:number,dy:number){
    const p=player()
    if(p&&!controls.wheel)controls.look(dx*2,dy*2,p.zoom)
  }
  track(canvas,{move:(_,dx,dy)=>look(dx,dy)})

  // Capture on the stable rail: its children change as the counters update.
  // A touch starts the action immediately, never again on a synthetic click.
  function tap(k:Key){controls.route('touch:'+k,true);controls.route('touch:'+k,false)}
  track(el('loadoutRail'),{start:e=>{
    const slot=(e.target as Element).closest<HTMLElement>('[data-slot]')?.dataset.slot
    const p=player()
    if(!p||!slot||!/^[1-5]$/.test(slot))return
    if(Number(slot)!==p.slot)tap(('slot'+slot) as Key)
    // Re-tap a ready slot to free both hands. During a draw, a repeated
    // tap remains a no-op rather than immediately undoing the selection.
    else if(p.alive&&!p.down&&!p.task&&!p.car&&!p.launched&&p.motion==='ground')tap('holster')
  }})
  const mini=el('mini')
  mini.setAttribute('aria-label',t(controls.prefs.bind.map.label))
  // Suppress the delayed compatibility click, which can hit the new map's
  // close button at the same screen location on a narrow phone.
  const suppressMapClick=(e:TouchEvent)=>{if(e.cancelable)e.preventDefault()}
  mini.ontouchend=suppressMapClick
  track(mini,{start:()=>tap('map')})

  // Either thumb can own fire. Losing a pointer on one side must not end
  // the other press or synthesize a second tap.
  let fireOwners=0
  for(const b of pad.querySelectorAll<HTMLElement>('[data-touch]')){
    const k=b.dataset.touch as Key
    if(k==='map'||k==='trainingHelper')b.ontouchend=suppressMapClick
    const send=(down:boolean)=>{
      controls.route('touch:'+k,down)
      if(k==='jump')controls.route('touch:vault',down)
    }
    if(k==='free'){
      const available=()=>{const p=player();return !!p?.alive&&flightLookAvailable(p.motion)}
      track(b,{
        start:()=>{controls.touchFreeLook=available()},
        move:(_,dx,dy)=>{if(available()&&controls.touchFreeLook)look(dx,dy)},
        end:()=>{controls.touchFreeLook=false}
      })
      continue
    }
    if(k==='fire'){
      track(b,{
        start:()=>{if(++fireOwners===1)send(true)},
        move:(_,dx,dy)=>{if(b.parentElement?.id==='touchAction')look(dx,dy)},
        end:cancelled=>{
          if(--fireOwners)return
          if(cancelled)controls.cancelTouch('fire')
          else send(false)
        }
      })
      continue
    }
    // Reuse the heart button without crowding narrow screens. A tap
    // keeps quick healing; a hold owns a drag until release or cancellation.
    if(k==='heal'){
      let pending=0
      track(b,{
        start:()=>{pending=window.setTimeout(()=>{
          pending=0
          controls.route('touch:healWheel',true)
        },holdMs)},
        move:(_,dx,dy)=>{if(controls.wheel?.code==='touch:healWheel')controls.look(dx,dy,1)},
        end:cancelled=>{
          if(pending){
            clearTimeout(pending)
            pending=0
            if(!cancelled){send(true);send(false)}
          }else if(cancelled)controls.cancelTouch('healWheel')
          else controls.route('touch:healWheel',false)
        }
      })
      continue
    }
    track(b,{
      start:()=>send(true),
      move:(_,dx,dy)=>{
        if(k==='cycle'&&controls.wheel?.code==='touch:cycle')controls.look(dx,dy,1)
        if(k==='ads')look(dx,dy)
      },
      end:cancelled=>{
        if(!cancelled){send(false);return}
        controls.cancelTouch(k)
        if(k==='jump')controls.cancelTouch('vault')
      }
    })
  }
  return ()=>{for(const reset of resets)reset()}
}
