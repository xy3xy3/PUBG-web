import type {BrMap} from '@rift/game'
import {adoptExteriorGrid,exteriorReady} from '@rift/game/exterior-elevation'

// A failed or unavailable worker leaves the lazy height sampler intact.
// The caller checks signal.aborted before allocating a view or starting RAF.
export async function prepareExterior(map:BrMap,signal:AbortSignal):Promise<void>{
  if(signal.aborted||exteriorReady(map)||typeof Worker==='undefined')return
  let worker:Worker
  try{
    worker=new Worker(new URL('./exteriorBake.worker.ts',import.meta.url),{type:'module'})
  }catch{return}
  return new Promise<void>(resolve=>{
    let closed=false
    function close(){
      if(closed)return
      closed=true
      clearTimeout(timer)
      signal.removeEventListener('abort',close)
      worker.terminate()
      resolve()
    }
    const timer=setTimeout(close,15000)
    signal.addEventListener('abort',close,{once:true})
    worker.onerror=event=>{event.preventDefault();close()}
    worker.onmessageerror=close
    worker.onmessage=({data})=>{
      if(!closed&&!signal.aborted&&data?.map===map)adoptExteriorGrid(map,data.buffer)
      close()
    }
    try{worker.postMessage(map)}catch{close()}
  })
}
