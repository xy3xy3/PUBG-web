import type {MapCamera} from './mapCamera.js'
import type {Point} from '@rift/game'

// Snapshot the intent on pointer-down. A pan, pinch, cancel, or release
// outside the canvas never also places a marker.
export function mapGesture(canvas:HTMLCanvasElement,camera:MapCamera,route:()=>boolean,mark:(p:Point,append:boolean)=>void,appendRight:(e:PointerEvent)=>boolean=e=>e.altKey){
  type Contact={x:number;y:number;startX:number;startY:number;moved:boolean;right:boolean;append:boolean}
  const contacts=new Map<number,Contact>()
  const at=(x:number,y:number)=>{
    const rect=canvas.getBoundingClientRect()
    return {u:(x-rect.left)/rect.width,v:(y-rect.top)/rect.height}
  }
  const suppress=(e:Event)=>{e.preventDefault();e.stopPropagation()}
  canvas.oncontextmenu=canvas.onmousedown=canvas.onmouseup=canvas.onauxclick=suppress
  canvas.onpointerdown=e=>{
    suppress(e)
    if(e.button!==0&&e.button!==2||contacts.size>=2)return
    canvas.focus({preventScroll:true})
    for(const c of contacts.values())c.moved=true
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:!!contacts.size,
      right:e.button===2,append:e.button===2?appendRight(e):route()})
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    const c=contacts.get(e.pointerId)
    if(!c)return
    if(!c.moved&&Math.hypot(e.clientX-c.startX,e.clientY-c.startY)<5)return
    c.moved=true
    const dx=e.clientX-c.x,dy=e.clientY-c.y
    const rect=canvas.getBoundingClientRect()
    if(contacts.size===2){
      const other=[...contacts.values()].find(q=>q!==c)!
      const before=Math.hypot(c.x-other.x,c.y-other.y)
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
      const {u,v}=at((c.x+other.x)/2,(c.y+other.y)/2)
      if(before>2&&after>2)camera.zoom(after/before,u,v)
      camera.pan(dx/rect.width/2,dy/rect.height/2)
    }else if(!c.right)camera.pan(dx/rect.width,dy/rect.height)
    c.x=e.clientX
    c.y=e.clientY
  }
  canvas.onpointerup=e=>{
    const c=contacts.get(e.pointerId)
    contacts.delete(e.pointerId)
    if(!c||c.moved||Math.hypot(e.clientX-c.startX,e.clientY-c.startY)>=5)return
    const {u,v}=at(e.clientX,e.clientY)
    if(u>=0&&u<=1&&v>=0&&v<=1)mark(camera.position(u,v),c.append)
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{contacts.delete(e.pointerId)}
  canvas.onwheel=e=>{
    suppress(e)
    if(!e.deltaY)return
    for(const c of contacts.values())c.moved=true
    const {u,v}=at(e.clientX,e.clientY)
    camera.zoom(e.deltaY<0?1.35:1/1.35,u,v)
  }
}
