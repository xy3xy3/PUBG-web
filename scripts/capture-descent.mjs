// Capture real game rigs, camera and flight HUD without loading the entire map.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {tmpdir} from 'node:os'

const out=resolve(process.argv[2]??tmpdir()+'/riftfall-descent')
const desired=process.argv.slice(3)
const mobile=Boolean(process.env.RIFT_MOBILE)
const viewport=process.env.RIFT_MOBILE==='portrait'?{width:390,height:844}:
  mobile?{width:844,height:390}:{width:1134,height:638}
const vite=await createServer({root:'apps/client',server:{host:'127.0.0.1',port:0,hmr:false}})
let browser
try{
  await vite.listen()
  const chrome=process.env.CHROME_PATH||'/usr/bin/google-chrome'
  browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:mobile})
  await page.route('**/descent-preview.html',r=>r.fulfill({contentType:'text/html',body:
    '<style>body{margin:0}</style><canvas></canvas><div id="hud">'+
    (mobile?'<i id="stick" hidden></i>':'')+'<div id="flightHud" hidden></div></div>'}))
  await page.goto(vite.resolvedUrls.local[0]+'descent-preview.html')
  const paths={
    game:'/@fs/'+resolve('packages/game/src/index.ts'),
    three:'/@fs/'+resolve('apps/client/node_modules/three/build/three.module.js')
  }
  const cases=['glide','sprint-glide','dive','diagonal-dive','opening','left-bank','right-bank','near-landing'].filter(id=>!desired.length||desired.includes(id))
  if(!cases.length)throw Error('No descent fixture matches the requested labels')
  await mkdir(out,{recursive:true})
  const report={}
  for(const id of cases){
    report[id]=await page.evaluate(async ({paths,id,viewport})=>{
      const {Models,Pilot}=await import('/src/scene/pilot.ts')
      const {Renderer}=await import('/src/render.ts')
      const {flightReadout,showFlightHud}=await import('/src/flightHud.ts')
      const {createGame,landingHeight}=await import(paths.game)
      const T=await import(paths.three)
      await import('/src/style.css')
      await import('/src/game.css')
      await import('/src/touchHud.css')
      const s=createGame({mode:'training',teamSize:1,difficulty:'normal',seed:71,bots:false},
        [{id:'pilot',name:'Pilot',team:0}])
      const p=s.players[0]
      const settings={
        glide:{y:88,pitch:-.325,vx:0,vy:-42,vz:-18,sprint:false},
        'sprint-glide':{y:88,pitch:-.325,vx:0,vy:-52,vz:-18,sprint:true},
        dive:{y:70,pitch:-1.45,vx:0,vy:-65,vz:-1,sprint:true},
        'diagonal-dive':{y:66,pitch:-1.45,vx:1,vy:-64,vz:-1,sprint:true},
        opening:{y:44,pitch:-.37,vy:-36,vz:-4,deploy:.625,wing:{bank:.43,turn:.70,rate:1.15,swing:.19,trim:.48}},
        'left-bank':{y:28,pitch:-.28,vy:-10,vz:-6,deploy:1,wing:{bank:-1,turn:-.55,rate:0,swing:-.85,trim:.12}},
        'right-bank':{y:25,pitch:-.28,vy:-10,vz:-7,deploy:1,wing:{bank:1,turn:.55,rate:0,swing:.85,trim:.12}},
        'near-landing':{y:2,pitch:-.24,vy:-7.5,vz:-5,deploy:1,wing:{bank:0,turn:0,rate:0,swing:0,trim:.1}}
      }[id]
      const motion=settings.wing?'chute':'fall'
      // Keep the stage open and origin stable; no gameplay clock is ticked.
      Object.assign(p,{x:0,yaw:0,z:0,slot:0,motion,...settings})
      const support=landingHeight(s,p.x,p.z,p.y+6)
      if(id==='near-landing')p.y=support+2
      const canvas=document.querySelector('canvas')
      const renderer=new Renderer(canvas)
      const webgl=renderer.webgl,camera=renderer.camera
      camera.aspect=viewport.width/viewport.height
      webgl.setSize(viewport.width,viewport.height)
      webgl.setClearColor(0x798672)
      webgl.autoClear=true
      const models=new Models(),pilot=new Pilot(models)
      const scene=new T.Scene()
      scene.add(pilot.root)
      const floor=new T.Mesh(new T.PlaneGeometry(450,450),new T.MeshStandardMaterial({color:0x89886a}))
      floor.rotation.x=-Math.PI/2
      floor.position.y=support-.08
      const grid=new T.GridHelper(360,36,0x686e56,0x747859)
      grid.position.y=support
      const sun=new T.DirectionalLight(0xfff0cb,2.6)
      sun.position.set(-3,8,5)
      scene.add(sun,new T.HemisphereLight(0xedf5ff,0xaaa281,2.2),floor,grid)
      const view={fpp:false,quality:'low',yaw:0,pitch:p.pitch,fov:65,zoom:1,shadows:false,distance:300,scale:1,aa:false,post:false}
      // Prime the fall before capturing an in-progress opening. A newly
      // spectated, already deployed pilot should not replay the tug.
      const staged=id==='opening',target=p.deploy
      const samples=staged?48+Math.round(target*.8*60):90
      for(let n=0;n<samples;n++){
        if(staged){
          p.motion=n<48?'fall':'chute'
          p.deploy=n<48?undefined:Math.min(target,(n-47)/(.8*60))
        }
        pilot.update(p,1/60,n/60,15,s)
        renderer.frame(s,p,view,1/60)
      }
      webgl.render(scene,camera)
      const hud=flightReadout(s,p)
      showFlightHud(document.querySelector('#flightHud'),hud)
      const center=new T.Vector3(p.x,p.y+1,p.z).project(camera)
      const torso=new T.Vector3(0,1,0).applyQuaternion(pilot.chest.getWorldQuaternion(new T.Quaternion()))
      const scalePositions=[...document.querySelectorAll('#flightHud .flightScale')].map(node=>{
        const {x,y,width,height}=node.getBoundingClientRect()
        const rail=node.parentElement.classList.contains('descent')?x+width-1:x
        return {x:Math.round(rail),y:Math.round(y),height:Math.round(height)}
      })
      const result={
        motion,clearance:Number((p.y-support).toFixed(1)),meter:hud,cameraPitchDeg:Number(T.MathUtils.radToDeg(camera.rotation.x).toFixed(1)),
        centerPx:[Math.round((1+center.x)*viewport.width/2),Math.round((1-center.y)*viewport.height/2)],
        pilotBankDeg:Number(T.MathUtils.radToDeg(pilot.root.rotation.z).toFixed(1)),
        torsoTiltFromVerticalDeg:Number(T.MathUtils.radToDeg(Math.acos(T.MathUtils.clamp(torso.y,-1,1))).toFixed(1)),
        wristSpanM:Number(pilot.body.risers[0].distanceTo(pilot.body.risers[1]).toFixed(3)),
        landingTuck:Number((pilot.body.approach??0).toFixed(3)),scalePositions
      }
      // Preserve pixels through the final DOM screenshot, even after WebGL's
      // transient default framebuffer has been cleared by the browser.
      const still=new Image()
      still.src=canvas.toDataURL('image/png')
      await still.decode()
      canvas.replaceWith(still)
      renderer.dispose()
      models.dispose()
      return result
    },{paths,id,viewport})
    await page.screenshot({path:resolve(out,id+'.png')})
    await page.reload()
    console.log(id,report[id])
  }
  await writeFile(resolve(out,'measurements.json'),JSON.stringify(report,null,2)+'\n')
}finally{
  await browser?.close()
  await vite.close()
}
