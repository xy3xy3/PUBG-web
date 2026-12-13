// Touch/pen browsers do not consistently dispatch HTML drag events. Capture
// the original button (not the whole pane) so taps still get a native click.
export function inventoryDrag(panel:HTMLElement,begin:(row:HTMLElement)=>void,highlight:(el:HTMLElement|null)=>void,
  end:()=>void,drop:(event:MouseEvent,index:string,target?:string)=>void){
  let owner:number|undefined,ignoreClick=false
  panel.addEventListener('click',e=>{
    if(!ignoreClick||!e.detail)return
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  panel.addEventListener('pointerdown',e=>{
    if(owner!==undefined||!e.isPrimary)return
    ignoreClick=false
    if((e.pointerType!=='touch'&&e.pointerType!=='pen')||e.button!==0)return
    const button=(e.target as Element).closest<HTMLElement>('button[data-do^="item:"]')
    const row=button?.closest<HTMLElement>('[data-entry]')
    if(!button||!row)return
    const id=e.pointerId
    button.setPointerCapture(id)
    owner=id
    const lifetime=new AbortController(),options={signal:lifetime.signal}
    const x=e.clientX,y=e.clientY,source=row.closest('[data-target]')
    let ghost:HTMLElement|undefined
    // Also hold off inventory refresh between down and the first move.
    row.draggable=false
    panel.classList.add('dragging')
    function destination(event:PointerEvent){
      const el=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-target]')
      return el&&el!==source&&panel.contains(el)?el:null
    }
    const move=(event:PointerEvent)=>{
      if(event.pointerId!==id)return
      if(!ghost){
        if(Math.hypot(event.clientX-x,event.clientY-y)<8)return
        begin(row)
        ghost=row.querySelector('.thumb')!.cloneNode(true) as HTMLElement
        ghost.classList.add('touch-carry')
        ghost.setAttribute('aria-hidden','true')
        panel.append(ghost)
      }
      event.preventDefault()
      ghost.style.transform='translate('+event.clientX+'px,'+event.clientY+'px) translate(-50%,-115%)'
      highlight(destination(event))
    }
    const finish=(event?:PointerEvent)=>{
      if(owner!==id)return
      owner=undefined
      lifetime.abort()
      const target=event&&ghost?destination(event):null
      ignoreClick=!event||!!ghost
      ghost?.remove()
      row.draggable=true
      if(button.hasPointerCapture(id))button.releasePointerCapture(id)
      end()
      if(event&&target)drop(event,row.dataset.entry!,target.dataset.target)
    }
    const cancel=()=>finish()
    button.addEventListener('pointermove',move,options)
    button.addEventListener('pointerup',event=>{
      if(event.pointerId!==id)return
      move(event)
      finish(event)
    },options)
    button.addEventListener('pointercancel',event=>{if(event.pointerId===id)cancel()},options)
    // Detached capture targets deliver lostpointercapture to the document.
    document.addEventListener('lostpointercapture',event=>{
      if(event.pointerId===id&&(event.target===button||!button.isConnected))cancel()
    },options)
    window.addEventListener('blur',cancel,options)
    window.addEventListener('pagehide',cancel,options)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},options)
  })
}
