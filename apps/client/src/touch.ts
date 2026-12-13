import {el,icon,type Icon} from './ui.js'
import {t} from './i18n.js'
import {controls} from './settings.js'
import {fullscreenTool} from './fullscreen.js'
import {holdMs,type Key} from './controls.js'
import type {Player} from '@rift/game'

export function touch(canvas:HTMLCanvasElement,player:()=>Player|undefined){
  if(!navigator.maxTouchPoints)return
  const button=(key:Key,img:Icon,label?:string)=>`<button data-touch="${key}" aria-label="${t(label??controls.prefs.bind[key].label)}">${icon(img,20)}</button>`
  el('hud').insertAdjacentHTML('beforeend',`
    <div id="touchPad">
    <div id="touchMenu">${button('pause','CirclePause')}${button('inventory','Backpack')}${button('map','MapPin')}${button('pov','Eye')}${fullscreenTool()}</div>
    <div id="stick"><i></i></div>
    <div id="touchAction">${button('jump','ChevronRight')}${button('interact','Check')}${button('ads','Crosshair')}${button('fire','Target')}${button('seat','Users')}${button('brake','CirclePause')}${button('handbrake','CircleParking')}</div>
    <div id="touchQuick">${button('reload','RotateCcw')}${button('heal','HeartPulse','Tap to heal · Hold for wheel')}${button('cycle','Bomb')}${button('slot1','Aperture')}${button('slot3','CircleDot')}${button('crouch','ChevronDown')}${button('dive','ChevronDown')}</div>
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
    const r=Math.max(36,Math.hypot(x,y))
    controls.stick={x:x/r,z:-y/r}
    controls.route('touch:sprint',r>51)
    knob.style.transform='translate('+36*x/r+'px,'+36*y/r+'px)'
  }
  track(stick,{start:move,move,end:cancelled=>{
    if(cancelled)controls.cancelTouch('sprint')
    else controls.route('touch:sprint',false)
    controls.stick={x:0,z:0}
    knob.style.transform=''
  }})
  track(canvas,{move:(_,dx,dy)=>{
    const p=player()
    if(p)controls.look(dx*2,dy*2,p.zoom)
  }})
  for(const b of pad.querySelectorAll<HTMLElement>('[data-touch]')){
    const k=b.dataset.touch as Key
    const send=(down:boolean)=>{
      controls.route('touch:'+k,down)
      if(k==='jump')controls.route('touch:vault',down)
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
      move:(_,dx,dy)=>{if(k==='cycle'&&controls.wheel?.code==='touch:cycle')controls.look(dx,dy,1)},
      end:cancelled=>{
        if(!cancelled){send(false);return}
        controls.cancelTouch(k)
        if(k==='jump')controls.cancelTouch('vault')
      }
    })
  }
  return ()=>{for(const reset of resets)reset()}
}
