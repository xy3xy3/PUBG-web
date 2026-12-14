// From the repository root: node scripts/visual-budget.mjs [desktop|mobile|high] ...
// CHROME, SAMPLES and OUTPUT are optional. Run with the same browser and
// hardware before/after a change. These are isolated WebGL costs, not game FPS.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const modes={
  desktop:{quality:'medium',width:960,height:540},
  mobile:{quality:'low',width:844,height:390},
  high:{quality:'high',width:1280,height:720}
}
const names=process.argv.length>2?process.argv.slice(2):['desktop','mobile']
const samples=Number(process.env.SAMPLES??12)
if(names.some(name=>!Object.hasOwn(modes,name))||!Number.isInteger(samples)||samples<1||samples>1000)
  throw Error('Expected desktop | mobile | high; SAMPLES must be 1–1000')
const out=resolve(process.env.OUTPUT??'playtest/visual-budget')
await mkdir(out,{recursive:true})
const vite=await createServer({root:'apps/client',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await vite.listen()
  const chrome='/usr/bin/google-chrome'
  browser=await chromium.launch({executablePath:process.env.CHROME??(existsSync(chrome)?chrome:undefined),
    args:['--enable-unsafe-swiftshader']})
  for(const name of names){
    const {quality,width,height}=modes[name]
    const mobile=name==='mobile'
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})
    const errors=[]
    page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    await page.route('**/visual-budget.html',r=>r.fulfill({contentType:'text/html',body:
      '<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>'}))
    await page.goto(vite.resolvedUrls.local[0]+'visual-budget.html')
    const result=await page.evaluate(async ({gamePath,quality,samples})=>{
      const {Renderer}=await import('/src/render.ts')
      const {graphicsInfo}=await import('/src/diagnostics.ts')
      const {createGame,ground}=await import(gamePath)
      const canvas=document.querySelector('canvas')
      const renderer=new Renderer(canvas)
      const webgl=renderer.webgl,gl=webgl.getContext(),info=webgl.info
      try{
        const s=createGame({mode:'training',seed:44,teamSize:1,bots:false,difficulty:'normal'},
          [{id:'local',name:'Local',team:0},{id:'near',name:'Near',team:0}])
        const p=s.players[0]
        // Repeatable roadside view of clothing, equipment, pickups and the garage.
        const at=(x,z)=>({x,y:ground('training',x,z),z})
        Object.assign(p,at(-10,22),{yaw:-.95,pitch:-.18})
        Object.assign(s.players[1],at(-12.2,18.2),{yaw:2.25})
        for(const [i,item] of ['med','drink','pack2','bandage'].entries())
          s.loot.push({id:'display-'+i,item,count:1,...at(-12.4+i*.62,20.8-i*.55)})
        const low=quality==='low'
        const v={yaw:p.yaw,pitch:p.pitch,fpp:false,zoom:1,fov:69,quality,shadows:!low,shadowLevel:low?'off':quality,
          distance:low?200:quality==='high'?720:450,scale:low ? .65 : 1,aa:!low,post:!low}
        await renderer.prepare('training',()=>{})
        // Keep shadow, world, foreground and all post passes in one counter.
        info.autoReset=false
        const pixel=new Uint8Array(4)
        const frames=[]
        for(let i=-4;i<samples;i++){
          info.reset()
          s.time=10+i/60
          const start=performance.now()
          renderer.render(s,p,v,1/60)
          const submitted=performance.now()
          // Synchronize once per frame for a conservative comparison. No game-loop changes.
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          const end=performance.now()
          if(i>=0)frames.push({submit:submitted-start,synced:end-start,calls:info.render.calls,triangles:info.render.triangles})
        }
        const row=new Uint8Array(canvas.width*4)
        gl.readPixels(0,Math.floor(canvas.height/2),canvas.width,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
        if(gl.getError()!==gl.NO_ERROR||gl.isContextLost()||new Set(row).size<40||frames.some(f=>!f.triangles))throw Error('Invalid frame')
        function stats(key){
          const values=frames.map(f=>f[key]).sort((a,b)=>a-b)
          const quantile=q=>Number(values[Math.ceil(values.length*q)-1].toFixed(2))
          return {p50:quantile(.5),p95:quantile(.95),max:quantile(1)}
        }
        return {quality,graphics:graphicsInfo(gl),size:[canvas.width,canvas.height],samples,
          calls:stats('calls'),triangles:stats('triangles'),memory:{...info.memory},
          submitMs:stats('submit'),syncedMs:stats('synced'),png:canvas.toDataURL()}
      }finally{renderer.dispose()}
    },{gamePath:'/@fs/'+resolve('packages/game/src/index.ts'),quality,samples})
    if(errors.length)throw Error(errors.join('\n'))
    const {png,...report}=result
    const data={profile:name,emulatedTouch:mobile,chromium:browser.version(),...report}
    await writeFile(resolve(out,name+'.png'),Buffer.from(png.split(',')[1],'base64'))
    await writeFile(resolve(out,name+'.json'),JSON.stringify(data,null,2)+'\n')
    console.log(JSON.stringify(data))
    await page.close()
  }
}finally{
  await browser?.close()
  await vite.close()
}
