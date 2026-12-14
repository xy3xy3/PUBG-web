import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {cp,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {createArena} from '../apps/server/src/http.js'

assert(existsSync('apps/client/dist/offline.js'),'Run pnpm build first')
const maps=['br','sanhok','training','tdm','foundry']
const selected=process.argv.slice(2)
assert(selected.every(id=>maps.includes(id)),'Unknown map. Choose from '+maps.join(', '))
const chrome='/usr/bin/google-chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME??(existsSync(chrome)?chrome:undefined),args:['--enable-unsafe-swiftshader','--no-sandbox']})
const root=await mkdtemp(join(tmpdir(),'rift-release-'))
const arena=createArena(5,root)
const errors:string[]=[]
try{
  await mkdir('playtest',{recursive:true})
  arena.server.listen(0,'127.0.0.1')
  await once(arena.server,'listening')
  const address=arena.server.address()
  assert(address&&typeof address==='object')
  const url='http://127.0.0.1:'+address.port
  const context=await browser.newContext({viewport:{width:920,height:650}})
  context.on('weberror',err=>errors.push(String(err.error())))
  // Model the legacy worker: even a query string returns its cached homepage.
  await writeFile(join(root,'index.html'),'<title>Legacy</title>')
  await writeFile(join(root,'offline.js'),`
    const release='riftfall-assets-legacy'
    self.oninstall=e=>e.waitUntil(caches.open(release).then(async cache=>{
      await cache.add('/index.html')
      await cache.put('/assets/old-renderer.js',new Response('old renderer'))
    }))
    self.onactivate=e=>e.waitUntil(self.clients.claim())
    self.onfetch=e=>{
      if(new URL(e.request.url).pathname==='/')
        e.respondWith(caches.match('/index.html'))
    }
  `)
  const legacy=await context.newPage()
  await legacy.goto(url)
  await legacy.evaluate(async()=>{
    await navigator.serviceWorker.register('/offline.js')
    await navigator.serviceWorker.ready
    localStorage.setItem('callsign','OfflineTester')
  })
  await legacy.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await cp('apps/client/dist',root,{recursive:true})
  assert.equal(await legacy.evaluate(()=>fetch('/?new').then(r=>r.text())),'<title>Legacy</title>')
  const boot=await context.newPage()
  await boot.goto(url+'/index')
  await boot.waitForSelector('#pilot.loaded')
  await legacy.waitForFunction(async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    return reg?.active?.state==='activated'&&!reg.installing&&!reg.waiting&&
      (await caches.keys()).some(k=>k.startsWith('riftfall-assets-')&&!k.endsWith('legacy'))
  })
  assert.equal(await legacy.title(),'Legacy')
  assert.equal(await boot.evaluate(()=>localStorage.getItem('callsign')),'OfflineTester')
  assert.equal(await legacy.evaluate(()=>fetch('/assets/old-renderer.js').then(r=>r.text())),'old renderer')
  await legacy.close()
  // A newer server document must win over the installed copy on normal navigation.
  const index=join(root,'index.html')
  await writeFile(index,(await readFile(index,'utf8')).replace('<head>','<head><meta name="latest" content="yes">'))
  const updated=await boot.goto(url)
  assert(updated?.fromServiceWorker())
  assert.equal(await boot.locator('meta[name=latest]').count(),1)
  await boot.locator('#server').filter({hasText:'Offline ready'}).waitFor()
  console.log('Stale worker upgraded, online navigation uses latest release')
  await boot.close()
  const stop=once(arena.server,'close',{signal:AbortSignal.timeout(5000)})
  arena.close()
  arena.server.closeAllConnections()
  await stop
  await context.setOffline(true)
  console.log('Server stopped and network disabled')
  for(const map of selected.length?selected:maps){
    const p=await context.newPage()
    const client=await context.newCDPSession(p)
    await client.send('Network.enable')
    await client.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
    const response=await p.goto(url)
    assert(response?.fromServiceWorker(),'Page must load from the installed release')
    assert.equal(await p.locator('meta[name=latest]').count(),0)
    await client.send('Network.overrideNetworkState',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
    assert.equal(await p.evaluate("fetch('/health').then(()=>true,()=>false)"),false)
    assert.equal(await p.evaluate('navigator.onLine'),false)
    await p.waitForSelector('#pilot.loaded')
    const dimensions=await p.evaluate(async map=>{
      const preview=new Image()
      preview.src='/lobby/'+map+'.jpg'
      await preview.decode()
      return [preview.naturalWidth,preview.naturalHeight]
    },map)
    assert.deepEqual(dimensions,[1440,720])
    if(map==='br'){
      for(const tree of ['fir','pine']){
        const atlas=await p.evaluate(async tree=>{
          const source=await fetch('/art/'+tree+'-crowns.webp')
          const image=await createImageBitmap(await source.blob())
          const canvas=document.createElement('canvas')
          canvas.width=48
          canvas.height=80
          const ctx=canvas.getContext('2d')!
          ctx.drawImage(image,0,0,48,80)
          const visible:number[]=[]
          for(let i=0;i<3;i++)for(let j=0;j<3;j++){
            const rgba=ctx.getImageData(i*16,j*32,16,j===2?16:32).data
            let leaves=0
            for(let k=3;k<rgba.length;k+=4)if(rgba[k]>48)leaves++
            visible.push(leaves)
          }
          const dimensions=[image.width,image.height]
          image.close()
          return {dimensions,visible}
        },tree)
        assert.deepEqual(atlas.dimensions,[1536,2560])
        assert(atlas.visible.every((n,i)=>n>8&&n<(i%3===2?256:512)),tree+' atlas has a blank or opaque view')
      }
      console.log('Offline foliage: 18 decoded canopy views')
    }
    const click=(name:string)=>p.locator('[data-do="'+name+'"]').first().click()
    await click('settings')
    await click('tab:Graphics')
    await click('quality:low')
    await click('close')
    const island=map==='br'||map==='sanhok'
    await click('mode:'+(island?'br':map==='foundry'?'tdm':map))
    if(island){
      await click('quickMap:'+map)
      await click('quickSize:2')
      assert.equal(await p.locator('.dropMaps [aria-pressed=true]').getAttribute('data-do'),'quickMap:'+map)
    }
    if(map==='foundry'){
      await click('options')
      await click('arena:foundry')
      await click('close')
    }
    const loading=p.waitForFunction(map=>document.querySelector('.loading')&&
      getComputedStyle(document.getElementById('overlay')!).backgroundImage.includes('/lobby/'+map+'.jpg'),map)
    await click('deploy')
    await loading
    await p.waitForSelector('#vitals b')
    await p.waitForSelector('#notice:empty',{state:'attached',timeout:20000})
    if(island){
      await p.keyboard.press('f')
      await p.waitForSelector('#vitals:has-text("fall")')
    }else{
      await p.keyboard.press('c')
      await p.waitForSelector('#vitals:has-text("crouch")')
    }
    await p.screenshot({path:'playtest/offline-'+map+'.jpg',quality:90})
    await p.close()
    console.log('No network, local deployment:',map)
  }
  assert.deepEqual(errors,[])
}finally{
  if(arena.server.listening)arena.close()
  await browser.close()
  await rm(root,{recursive:true,force:true})
}
