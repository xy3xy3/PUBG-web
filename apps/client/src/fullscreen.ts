import {icon,toast,tool} from './ui.js'
import {t} from './i18n.js'

const doc=document as Document & {webkitFullscreenElement?:Element;webkitExitFullscreen?():void}
const root=doc.documentElement as HTMLElement & {webkitRequestFullscreen?():void}
const active=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement)

export function fullscreenTool(){
  return active()?tool('fullscreen','Minimize','Exit fullscreen'):tool('fullscreen','Maximize','Enter fullscreen')
}

export function syncFullscreen(){
  const full=active()
  for(const button of doc.querySelectorAll<HTMLButtonElement>('[data-do="fullscreen"]')){
    button.title=t(full?'Exit fullscreen':'Enter fullscreen')
    button.setAttribute('aria-label',button.title)
    button.innerHTML=icon(full?'Minimize':'Maximize')
  }
}

export async function toggleFullscreen(){
  try{
    if(doc.fullscreenElement)await doc.exitFullscreen()
    else if(doc.webkitFullscreenElement)doc.webkitExitFullscreen!()
    else if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
    else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen()
    else toast('Fullscreen unavailable')
  }catch{
    toast('Fullscreen unavailable')
  }
}

doc.addEventListener('fullscreenchange',syncFullscreen)
doc.addEventListener('webkitfullscreenchange',syncFullscreen)
doc.addEventListener('webkitfullscreenerror',()=>toast('Fullscreen unavailable'))
