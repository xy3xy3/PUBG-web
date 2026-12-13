/// <reference lib="webworker" />
export {}
declare const OFFLINE_VERSION:string
declare const OFFLINE_ASSETS:string[]
const worker=self as unknown as ServiceWorkerGlobalScope
const prefix='riftfall-assets-'
const release=prefix+OFFLINE_VERSION
const resources=new Set(OFFLINE_ASSETS)

// Activate only after a whole release is available, without reloading an open match.
worker.addEventListener('install',e=>{
  e.waitUntil(caches.open(release).then(cache=>cache.addAll(
    OFFLINE_ASSETS.map(file=>new Request(file,{cache:'reload'}))
  )).then(()=>worker.skipWaiting()))
})
worker.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    // The previous client may still need its lazy renderer after an update.
    const older=(await caches.keys()).filter(key=>key.startsWith(prefix)&&key!==release)
    for(const key of older.slice(0,-1))await caches.delete(key)
    await worker.clients.claim()
  })())
})

async function entry(request:Request){
  try{
    const response=await fetch(request,{cache:'no-store',signal:AbortSignal.timeout(3000)})
    if(response.ok)return response
  }catch{
    // Offline or slow server. Only use HTML from a fully cached release.
  }
  return await caches.match('/index.html',{cacheName:release})??Response.error()
}

worker.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=new URL(e.request.url)
  if(url.origin!==worker.location.origin)return
  const path=url.pathname
  if(path==='/'||path==='/index'||path==='/index.html'){
    e.respondWith(entry(e.request))
    return
  }
  if(path.startsWith('/assets/')&&!resources.has(path)){
    e.respondWith(caches.match(path).then(hit=>hit??fetch(e.request)))
    return
  }
  if(!resources.has(path))return
  e.respondWith(caches.open(release).then(cache=>cache.match(path)).then(hit=>hit??fetch(e.request)))
})
