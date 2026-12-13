// Refresh the small transparent inventory renders from the in-game models.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const vite=await createServer({root:'apps/client',server:{host:'127.0.0.1',port:5284,hmr:false}})
let browser
try{
  await vite.listen()
  const chrome=process.env.CHROME_PATH||'/usr/bin/google-chrome'
  browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage()
  await page.route('**/equipment.html',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(vite.resolvedUrls.local[0]+'equipment.html')
  const renders=await page.evaluate(async gamePath=>{
    const {Models}=await import('/src/scene/pilot.ts')
    const {guns,items,weapon}=await import(gamePath)
    const T=await import('/@fs/'+gamePath.slice(5,gamePath.indexOf('packages/game'))+'apps/client/node_modules/three/build/three.module.js')
    const canvas=document.querySelector('canvas')
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
    const models=new Models(),scene=new T.Scene(),frames={}
    const camera=new T.OrthographicCamera(-1,1,1,-1,.01,12)
    camera.position.z=4
    const key=new T.DirectionalLight(0xfff4da,4)
    key.position.set(2,3,2)
    scene.add(new T.HemisphereLight(0xe0faff,0xffe8d4,3.3),key)
    const gear=Object.keys(items).filter(k=>items[k].kind==='gear')
    for(const id of [...Object.keys(guns),...gear]){
      const wearable=gear.includes(id)
      renderer.setSize(wearable?200:336,wearable?200:156)
      const group=new T.Group()
      const scoped=['DMR','Sniper'].includes(guns[id]?.category)
      const mesh=wearable?models.gear(id):models.tool(scoped?weapon(id,['scope']):id)
      if(wearable)mesh.rotation.set(.19,id.startsWith('pack')?.58:Math.PI+.54,0)
      else if(id==='blade')mesh.rotation.z=-1.31
      else mesh.rotation.set(.09,-1.51,0)
      group.add(mesh)
      scene.add(group)
      const bounds=new T.Box3().setFromObject(group,true)
      const {x,y}=bounds.getSize(new T.Vector3())
      group.position.sub(bounds.getCenter(new T.Vector3()))
      const aspect=canvas.width/canvas.height
      const factor=.54*Math.max(x/aspect,y)
      camera.left=-(camera.right=aspect*factor)
      camera.bottom=-(camera.top=factor)
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      frames[id]=canvas.toDataURL('image/webp',.96).split(',')[1]
      scene.remove(group)
    }
    models.dispose()
    renderer.dispose()
    return frames
  },'/@fs/'+resolve('packages/game/src/index.ts'))
  await mkdir('apps/client/public/kits',{recursive:true})
  for(const [id,data] of Object.entries(renders)){
    if(data.length<1200)throw Error('Empty kit render: '+id)
    await writeFile('apps/client/public/kits/'+id+'.webp',Buffer.from(data,'base64'))
  }
  console.log(Object.keys(renders).length+' kit renders')
}finally{
  await browser?.close()
  await vite.close()
}
