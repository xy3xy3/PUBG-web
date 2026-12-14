// Run from the workspace root: node scripts/capture-maps.mjs [br|sanhok|tdm|foundry|training]
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'

const views={
  br:{from:[-151,138,26],to:[-122,118,-3],fov:37,plane:[-124,120,0]},
  sanhok:{from:[-158,137,176],to:[-12,0,24],fov:46},
  tdm:{from:[-18,9,7],to:[-3,5.5,-14],fov:41},
  foundry:{from:[18,13.6,25],to:[0,15,-12],fov:48},
  training:{from:[-19,6.6,13],to:[-9,3.8,21],fov:38}
}
const chosen=process.argv.slice(2)
if(chosen.some(id=>!Object.hasOwn(views,id)))throw Error('Unknown map: use '+Object.keys(views).join(', '))
const vite=await createServer({root:'apps/client',server:{host:'127.0.0.1',port:5283,hmr:false}})
let browser
try{
  await vite.listen()
  const chrome=process.env.CHROME_PATH || '/usr/bin/google-chrome'
  browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1440,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.route('**/map-camera.html',request=>request.fulfill({
    contentType:'text/html',
    body:'<style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>'
  }))
  await page.goto(vite.resolvedUrls.local[0]+'map-camera.html')
  await page.evaluate(async gamePath=>{
    const {Renderer}=await import('/src/render.ts')
    const {createGame,eye}=await import(gamePath)
    const canvas=document.querySelector('canvas')
    window.capture=async (map,view)=>{
      const {from,to,fov,plane}=view
      const mode=map==='foundry'?'tdm':map==='sanhok'?'br':map
      const config={mode,brMap:map==='sanhok'?'sanhok':'br',arena:map==='foundry'?'foundry':'switchyard',teamSize:1,bots:false,difficulty:'normal',seed:11}
      const state=createGame(config,[{id:'camera',name:'View',team:0}])
      const observer=state.players[0]
      const renderer=new Renderer(canvas)
      await renderer.prepare(map,()=>{})
      // A holstered first-person observer pins the lens without drawing a foreground avatar.
      Object.assign(observer,{motion:'ground',slot:0})
      const offset=eye(observer).y-observer.y
      Object.assign(observer,{x:from[0],y:from[1]-offset,z:from[2]})
      const dx=to[0]-from[0],dz=to[2]-from[2]
      observer.yaw=Math.atan2(dx,-dz)
      observer.pitch=Math.atan2(to[1]-from[1],Math.hypot(dx,dz))
      state.players=plane?[{...observer,id:'crew',motion:'plane'}]:[]
      if(plane)state.plane={x:plane[0],y:plane[1],z:plane[2]}
      state.loot=[]
      state.time=view.time??8.36
      const options={yaw:observer.yaw,pitch:observer.pitch,fpp:true,zoom:1,fov,quality:'high',shadows:true,shadowLevel:'high',distance:780,scale:1,aa:true,post:true}
      renderer.render(state,observer,options,1/30)
      const gl=canvas.getContext('webgl2')
      const row=new Uint8Array(canvas.width*4)
      gl.readPixels(0,canvas.height/2,canvas.width,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
      if(new Set(row).size<40)throw Error('Unusable frame: '+map)
      window.release=()=>renderer.dispose()
    }
  },'/@fs/'+resolve('packages/game/src/index.ts'))
  for(const map of chosen.length?chosen:Object.keys(views)){
    await page.evaluate(([map,view])=>window.capture(map,view),[map,views[map]])
    const path=resolve('apps/client/public/lobby',map+'.jpg')
    let bytes
    for(let quality=94;quality>=74;quality-=4){
      bytes=(await page.screenshot({path,type:'jpeg',quality})).length
      if(bytes<400000)break
    }
    if(bytes>=400000||errors.length)throw Error('Capture failed: '+map+' '+errors.join('\n'))
    console.log(path,bytes)
    await page.evaluate(()=>window.release())
  }
}finally{
  await browser?.close()
  await vite.close()
}
