// Bake two transparent Pilot/Outfit sheets; no live preview renderer in the UI.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'

const vite=await createServer({root:'apps/client',server:{host:'127.0.0.1',port:5287,hmr:false}})
let browser
try{
  await vite.listen()
  const chrome=process.env.CHROME_PATH||'/usr/bin/google-chrome'
  browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  await page.route('**/character.html',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(vite.resolvedUrls.local[0]+'character.html')
  const images=await page.evaluate(async base=>{
    const T=await import('/@fs/'+base+'/apps/client/node_modules/three/build/three.module.js')
    const {Models,Pilot}=await import('/src/scene/pilot.ts')
    const {createGame}=await import('/@fs/'+base+'/packages/game/src/index.ts')
    const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:71,bots:false},[{id:'pilot',name:'Pilot',team:0}])
    const p=s.players[0]
    Object.assign(p,{x:0,y:0,z:0,yaw:0,slot:0,slots:[]})
    const canvas=document.querySelector('canvas'),w=336,h=700
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.setSize(w,h)
    renderer.setClearColor(0x000000,0)
    const models=new Models(),scene=new T.Scene(),c=new T.OrthographicCamera(-.47,.47,.97916,-.97916,.01,30)
    c.position.set(0,.935,5);c.lookAt(0,.935,0)
    const sun=new T.DirectionalLight(0xffefda,3.1),rim=new T.DirectionalLight(0xcfe2ff,2.45)
    sun.position.set(-4,4,5);rim.position.set(3,3,-4)
    scene.add(sun,rim,new T.HemisphereLight(0xedf5ff,0xbba88e,1.93))
    const images={},mask=new T.MeshBasicMaterial({colorWrite:false})
    for (const gender of ['male','female']){
      const atlas=document.createElement('canvas')
      atlas.width=w*5;atlas.height=h*2
      const ctx=atlas.getContext('2d')
      for(let i=0;i<10;i++){
        const level=(i-1)%3+1,kind=i<4?'pack':i<7?'armor':'helmet'
        Object.assign(p,{appearance:gender,helmet:{level:kind==='helmet'?level:0,hp:100},armor:{level:kind==='armor'?level:0,hp:100},pack:kind==='pack'?level:0})
        const pilot=new Pilot(models)
        for(let frame=0;frame<5;frame++)pilot.update(p,1/60,frame/60,2,s)
        pilot.root.rotation.y=Math.PI-.385
        scene.add(pilot.root)
        // All visible geometry except this layer should write depth only,
        // so the pack correctly disappears behind the shoulders and arms.
        if(i)pilot.root.traverseVisible(n=>{
          if(n.isMesh&&n.name!==kind+level){n.material=mask;n.renderOrder=-10}
        })
        renderer.render(scene,c)
        ctx.drawImage(canvas,w*(i%5),h*Math.floor(i/5))
        scene.remove(pilot.root)
      }
      images[gender]=atlas.toDataURL('image/webp',.94).split(',')[1]
    }
    models.dispose();mask.dispose();renderer.dispose();return images
  },resolve('.').replaceAll('\\','/'))
  for(const [key,image] of Object.entries(images)){
    if(image.length<1200)throw Error('Empty character render: '+key)
    const file=key==='female'?'inventory-pilot-f.webp':'inventory-pilot.webp'
    await writeFile('apps/client/src/art/'+file,Buffer.from(image,'base64'))
  }
}finally{
  await browser?.close()
  await vite.close()
}
