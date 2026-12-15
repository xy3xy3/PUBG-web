/**
 * Optional production browser smoke check. Reads a JSON walk plan and tests
 * only the built client's exploration UI on an ephemeral localhost origin.
 * Usage: node --import tsx scripts/exterior-browser.mjs plan.json [both|keyboard|touch]
 */
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=resolve(process.env.RIFT_ROOT??'.')
const {chromium}=await import(pathToFileURL(resolve(root,'node_modules/playwright/index.mjs')).href)
const {createArena}=await import(pathToFileURL(resolve(root,'apps/server/src/http.ts')).href)
const g=await import(pathToFileURL(resolve(root,'packages/game/src/index.ts')).href)
const [file,mode='both']=process.argv.slice(2)
assert(file&&['both','keyboard','touch'].includes(mode),'Pass a plan.json and optional both|keyboard|touch')
const plan=JSON.parse(readFileSync(file,'utf8'))
assert(['br','sanhok'].includes(plan.map)&&typeof plan.visit==='string','Invalid map/visit')
const arrival=g[plan.arrivalExport]
assert.equal(typeof arrival,'function','Unknown arrival export')
const {x,z,yaw}=arrival()
const expected=g.createExplorer(plan.map)
g.placeExplorer(expected,x,z,0)
assert(expected.grounded&&!expected.flying,'Walk plan must start on land')
const dist=resolve(root,'apps/client/dist')
assert(existsSync(resolve(dist,'index.html')),'Build the client before running this test')
const timeout=Number(process.env.RIFT_TIMEOUT_MS??180000)
const scale=Number(process.env.RIFT_DPR??1)
assert(Number.isFinite(timeout)&&timeout>0&&Number.isFinite(scale)&&scale>0&&scale<=2)
const args=process.env.RIFT_SWIFTSHADER==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']:[]
const server=createArena(5,dist)
let browser
const chart='#exteriorChart', scene='#exteriorExplorer', picker='#exteriorWalkLandmarks'
try {
  server.server.listen(0,'127.0.0.1')
  await once(server.server,'listening')
  const address=server.server.address()
  assert(address&&typeof address==='object')
  const url='http://127.0.0.1:'+address.port
  browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args})
  console.log('Chromium',browser.version(),'built client',plan.map,plan.visit)
  for(const input of mode==='both'?['keyboard','touch']:[mode]){
    const touch=input==='touch', error=[]
    const c=await browser.newContext({viewport:touch?{width:390,height:844}:{width:1000,height:640},
      deviceScaleFactor:scale,isMobile:touch,hasTouch:touch,locale:'en-US'})
    try {
      const p=await c.newPage()
      p.setDefaultTimeout(timeout)
      p.on('pageerror',e=>error.push(e.message))
      p.on('console',e=>{if(e.type()==='error')error.push(e.text())})
      const click=async sel=>touch?p.locator(sel).tap():p.locator(sel).click()
      const act=name=>click('[data-do="'+name+'"]:visible')
      const position=()=>p.locator(scene).evaluate(n=>({pos:n.dataset.position.split(',').map(Number),flight:n.dataset.flight}))
      const waitFoot=({ux,uz,origin},dir,goal)=>p.waitForFunction(({scene,ux,uz,origin,dir,goal})=>{
        const n=document.querySelector(scene)
        if(n?.dataset.flight!=='false')return false
        const [x,,z]=n.dataset.position.split(',').map(Number)
        return dir*(ux*x+uz*z-origin-goal)>=0
      },{scene,ux,uz,origin,dir,goal},{timeout})
      const inspect=async()=>{
        const {controls,view}=await p.locator(chart+' [role=dialog]').evaluate(dialog=>({
          view:[innerWidth,innerHeight],
          controls:Array.from(dialog.querySelectorAll('button,select'),el=>{
            const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
            return {height:r.height,onScreen:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&el.contains(hit)}
          })
        }))
        assert(controls.length>=3&&controls.every(({height,onScreen})=>height>=32&&onScreen),input+' clipped/small map controls')
        return view
      }
      await p.goto(url)
      await act('exterior')
      await act('exteriorMap:'+plan.map)
      await p.waitForSelector(scene+'[data-ready="true"]')
      if(touch)await click('#exteriorMap');else await p.keyboard.press('m')
      await p.waitForSelector(chart+':not([hidden])')
      await inspect()
      if(touch)await p.setViewportSize({width:568,height:320})
      const view=await inspect()
      if(plan.visit.startsWith('#'))await click(plan.visit)
      else await p.locator(picker).selectOption(plan.visit)
      await p.waitForSelector(chart+'[hidden]',{state:'attached'})
      await p.waitForFunction(({scene,x,z})=>{
        const n=document.querySelector(scene)
        if(n?.dataset.flight!=='false')return false
        const [px,,pz]=n.dataset.position.split(',').map(Number)
        return Math.hypot(px-x,pz-z)<.09
      },{scene,x,z},{timeout})
      if(!plan.visit.startsWith('#'))assert.equal(await p.locator(picker).inputValue(),'')
      const start=(await position()).pos
      assert(Math.abs(start[1]-expected.y)<.12,'Unexpected entry level')
      console.log(input,'ARRIVE',view,start)
      await p.exposeFunction('logExteriorProgress',v=>console.log(new Date().toISOString().slice(11,19),input,'MOVING',v))
      await p.locator(scene).evaluate(n=>{
        window.__exteriorSmoke=[]
        new MutationObserver(()=>{
          const count=window.__exteriorSmoke.push([n.dataset.position,n.dataset.flight])
          if(count%24===0)void window.logExteriorProgress(n.dataset.position)
        })
          .observe(n,{attributes:true,attributeFilter:['data-position']})
      })
      const cdp=touch?await c.newCDPSession(p):undefined
      const point=async (key,id)=>{
        const r=await p.locator('[data-ext-key="'+key+'"]').boundingBox()
        assert(r,'No touch button for '+key)
        return {x:r.x+r.width/2,y:r.y+r.height/2,id}
      }
      const steps=plan.walk?.[input]??[]
      assert(steps.length,'Missing '+input+' walking route')
      for(const step of steps){
        const goal=step.target,pace=step.fast!==false
        const dirs={x:[1,0],z:[0,1],forward:[Math.sin(yaw),-Math.cos(yaw)],right:[Math.cos(yaw),Math.sin(yaw)]}
        assert(Object.hasOwn(dirs,step.axis)&&Number.isFinite(goal),'Invalid waypoint')
        const [ux,uz]=dirs[step.axis],origin=step.axis==='x'||step.axis==='z'?0:x*ux+z*uz
        const progress=([px,,pz])=>ux*px+uz*pz-origin
        for(let attempt=0;attempt<4;attempt++){
          const before=await position()
          const along=progress(before.pos)
          if(Math.abs(along-goal)<.4)break
          const sign=Math.sign(goal-along)
          const dir=Math.atan2(ux*sign,-uz*sign)
          const turn=(dir-yaw)/(Math.PI/2), cardinal=Math.round(turn)
          assert(Math.abs(turn-cardinal)<.001,'Use forward/right axes for a noncardinal arrival')
          const k='wdsa'[((cardinal%4)+4)%4]
          const fast=pace&&Math.abs(along-goal)>2
          if(cdp){
            const points=[await point('Key'+k.toUpperCase(),1)]
            if(fast)points.push(await point('ShiftLeft',2))
            await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
          } else {
            if(fast)await p.keyboard.down('Shift')
            await p.keyboard.down(k)
          }
          try{
            await waitFoot({ux,uz,origin},sign,goal-sign*(fast ? .38 : .2))
          }finally{
            if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
            else {await p.keyboard.up(k);if(fast)await p.keyboard.up('Shift')}
          }
          await p.locator(scene).evaluate(n=>new Promise(done=>{
            const next=new MutationObserver(()=>{next.disconnect();done()})
            next.observe(n,{attributes:true,attributeFilter:['data-position']})
          }))
        }
        const at=await position()
        assert.equal(at.flight,'false')
        assert(Math.abs(progress(at.pos)-goal)<.78,input+' missed '+step.name+' '+at.pos)
        if(step.eye!==undefined)assert(Math.abs(at.pos[1]-step.eye)<.4,input+' wrong floor '+step.name+' '+at.pos)
        console.log(input,'WAYPOINT',step.name,at.pos)
      }
      const trace=await p.evaluate(()=>window.__exteriorSmoke),end=(await position()).pos
      assert(trace.length>2&&trace.every(row=>row[1]==='false'),'Missing ground trace')
      const points=[start,...trace.map(([str])=>str.split(',').map(Number)),end]
      const distance=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[2]-points[i][2]),0)
      assert(distance>(plan.minDistance??2),'Did not complete enough of the walking route')
      await click('#exteriorExit')
      await p.waitForSelector(scene,{state:'detached'})
      await p.waitForSelector('[data-do="exterior"]:visible')
      assert.deepEqual(error,[])
      console.log(input,'PASS',distance.toFixed(1)+' m walked',trace.length,'actual on-foot samples; lobby restored')
    } finally {await c.close()}
  }
} finally {
  try{await browser?.close()}finally{server.close()}
}
