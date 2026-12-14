// Run from the workspace root: pnpm exec tsx scripts/inventory-touch.ts.
// Isolate the actual inventory + styles and command queue, without running a WebGL match.
import assert from 'node:assert/strict'
import {chromium,devices,type Page} from 'playwright'
import {createGame,type Command} from '@rift/game'
import {existsSync} from 'node:fs'
import {createServer} from 'vite'
const server=await createServer({root:'apps/client',server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
const host=server.resolvedUrls!.local[0].replace(/\/$/,'')
const chrome='/usr/bin/google-chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME??(existsSync(chrome)?chrome:undefined),args:['--no-sandbox']})
const errors:string[]=[]
async function fixture(page:Page){
  page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
  const s=createGame({mode:'training',seed:44,teamSize:1,bots:false,difficulty:'normal'},[{id:'p',name:'Pilot',team:0}])
  const [p]=s.players
  p.bag={drink:4,bandage:4,aid:3,med:1,pain:1,stim:1,core:5,spark:5,smoke:1,frag:1}
  s.loot=[{id:'stack',item:'drink',count:3,x:p.x,y:p.y,z:p.z}]
  await page.route('**/inventory-touch',r=>r.fulfill({contentType:'text/html',body:`
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <div id="hud"></div><div id="overlay"></div><div id="toast"></div>
    <script type="module">
      import '/src/style.css?import'
      import '/src/game.css?import'
      import '/src/inventoryMobile.css?import'
      import '/src/fieldHud.css?import'
      import '/src/touchHud.css?import'
      import {inventory} from '/src/panels.ts'
      import {controls} from '/src/settings.ts'
      import {hud,initHud} from '/src/hud.ts'
      import {hide} from '/src/ui.ts'
      initHud()
      controls.prefs.showMap=false
      if(navigator.maxTouchPoints)document.querySelector('#hud').insertAdjacentHTML('beforeend','<div id="stick" hidden></div>')
      window.openPack=s=>{window.game=s;inventory(s,s.players[0])}
      window.closePack=hide
      window.drawTask=(task,spectating=false)=>{
        const s=window.game,p=s.players[0]
        p.task=task
        hud(s,p,spectating?{...p,id:'viewer',alive:false}:p,'Local match',()=>null,0,100,performance.now(),null)
      }
      window.readCommands=()=>controls.commands.splice(0)
    </script>`}))
  await page.goto(host+'/inventory-touch')
  await page.waitForFunction('!!window.openPack')
  await page.evaluate('openPack('+JSON.stringify(s)+')')
  await page.locator('.inventory').waitFor()
}
async function checkMedicine(page:Page){
  const meter=page.locator('#inventoryMedicine')
  assert.equal(await meter.isVisible(),false)
  await page.evaluate('drawTask({kind:"heal",target:"aid",time:3,duration:6})')
  assert.equal(await meter.isVisible(),true)
  assert.equal(await meter.getAttribute('aria-label'),'First aid')
  assert.equal(await meter.getAttribute('aria-valuenow'),'50')
  assert.equal(await page.locator('#prompt').isVisible(),false)
  // Hit-test normally, then make the timer a target for one synchronous
  // check to confirm it really paints above the blurred inventory.
  assert.ok(await meter.evaluate(node=>{
    const box=node.getBoundingClientRect()
    const x=box.left+box.width/2,y=box.top+box.height/2
    const through=!node.contains(document.elementFromPoint(x,y))&&getComputedStyle(node).pointerEvents==='none'
    node.style.pointerEvents='auto'
    const onTop=node.contains(document.elementFromPoint(x,y))
    node.style.removeProperty('pointer-events')
    return through&&onTop&&Math.abs(x-innerWidth/2)<1&&Math.abs(y-innerHeight/2)<1&&
      Math.abs(box.width-box.height)<1&&box.top>=0&&box.bottom<=innerHeight
  }))
  await page.evaluate('drawTask({kind:"heal",target:"aid",time:1.5,duration:6})')
  assert.equal(await meter.getAttribute('aria-valuenow'),'75')
  assert.equal(await meter.locator('b').textContent(),'1.5')
  assert.equal(await meter.locator('circle[pathLength]').count(),1)
  const node=await meter.elementHandle(),position=await meter.boundingBox()
  assert.ok(node&&position)
  assert.equal(await page.locator('#reticle').isVisible(),false)
  await page.evaluate('closePack()')
  assert.equal(await meter.count(),1)
  assert.equal(await meter.isVisible(),true)
  assert.equal(await page.locator('#prompt').isVisible(),false)
  assert.deepEqual(await meter.boundingBox(),position)
  assert.equal(await meter.locator('b').textContent(),'1.5')
  const touch=await page.evaluate(()=>!!navigator.maxTouchPoints)
  assert.equal(await meter.locator('kbd').isVisible(),!touch)
  if(!touch)assert.equal(await meter.locator('kbd').textContent(),'Backspace')
  await page.evaluate('drawTask({kind:"heal",target:"aid",time:.9,duration:6});openPack(game);openPack(game)')
  assert.ok(await node.evaluate(n=>n===document.querySelector('#inventoryMedicine')))
  assert.deepEqual(await meter.boundingBox(),position)
  assert.equal(await meter.locator('b').textContent(),'0.9')
  await page.evaluate('closePack();drawTask({kind:"heal",target:"aid",time:0,duration:6})')
  assert.equal(await meter.isVisible(),false)
  assert.equal(await page.locator('#reticle').isVisible(),true)
  await page.evaluate('drawTask({kind:"boost",target:"drink",time:2,duration:4});openPack(game)')
  assert.equal(await meter.getAttribute('aria-label'),'Energy drink')
  assert.deepEqual(await meter.boundingBox(),position)
  assert.equal(await page.locator('.boost-gauge .medicine-preview').count(),1)
  await page.evaluate('document.querySelector("#hud").hidden=true')
  assert.equal(await meter.isVisible(),false)
  await page.evaluate('document.querySelector("#hud").hidden=false')
  await page.evaluate('closePack();document.querySelector("#overlay").hidden=false')
  assert.equal(await meter.isVisible(),false)
  await page.evaluate('openPack(game)')
  assert.equal(await meter.isVisible(),true)
  await page.evaluate('drawTask({kind:"boost",target:"drink",time:1,duration:4},true)')
  assert.equal(await meter.isVisible(),false)
  await page.evaluate('drawTask(null)')
  assert.equal(await meter.isVisible(),false)
  await page.evaluate('closePack();drawTask({kind:"reload",time:2,duration:4})')
  assert.equal(await page.locator('#reloadNotice').isVisible(),true)
  await page.evaluate('openPack(game)')
  assert.equal(await meter.isVisible(),false)
  await page.evaluate('drawTask(null)')
}
async function check(width:number,height:number){
  const p=await browser.newPage({userAgent:devices[width<390?'Pixel 5':'iPhone 13'].userAgent,viewport:{width,height},isMobile:true,hasTouch:true,locale:'en-US'})
  p.setDefaultTimeout(5000)
  await fixture(p)
  await checkMedicine(p)
  // Leave the overlay active throughout the drag, split and scroll checks.
  await p.evaluate('drawTask({kind:"heal",target:"bandage",time:2,duration:4})')
  const session=await p.context().newCDPSession(p)
  const point=async(selector:string)=>{
    const box=await p.locator(selector).first().boundingBox()
    assert.ok(box)
    return {x:box.x+box.width/2,y:box.y+box.height/2}
  }
  type Point={x:number;y:number}
  const send=(type:'touchStart'|'touchMove'|'touchEnd'|'touchCancel',...touchPoints:Point[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const commands=()=>p.evaluate<Command[]>('readCommands()')
  async function slide(a:Point,b:Point){
    await send('touchStart',a)
    await send('touchMove',{x:.7*a.x+.3*b.x,y:.7*a.y+.3*b.y})
    await send('touchMove',b)
  }
  const pack='#backpack [data-item=drink] button:first-child',near='#nearby [data-item=drink] button:first-child'
  const start=await point(pack),ground={x:(await point('#nearby')).x,y:start.y}
  await p.locator(pack).tap()
  await p.locator(near).tap()
  assert.deepEqual(await commands(),[{op:'use',id:'drink'},{op:'take',id:'stack',pickup:'menu'}])
  await p.locator('#backpack [data-item=drink] [data-do^="split:"]').tap()
  await p.locator('#splitStack input').fill('1')
  await p.locator('#splitStack [type=submit]').tap()
  assert.deepEqual(await commands(),[{op:'drop',id:'drink',count:1}])
  await p.locator('#backpack').evaluate(section=>{section.scrollTop=0})
  await slide(start,ground)
  await p.locator('#nearby.dropTarget').waitFor({timeout:2500})
  await send('touchEnd')
  const dropped=[{op:'drop',id:'drink'}]
  assert.deepEqual(await commands(),dropped)
  const clean=async()=>assert.equal(await p.locator('.touch-carry,.dragging,.dropTarget,.compatible,.item[draggable=false]').count(),0)
  await clean()
  await slide(await point(near),start)
  await send('touchEnd')
  assert.deepEqual(await commands(),[{op:'take',id:'stack',pickup:'drag'}])
  // A cancelled/aborted drag and a release outside a target are never a tap.
  await slide(start,ground)
  await p.locator('#nearby.dropTarget').waitFor()
  await send('touchCancel')
  await clean()
  await slide(start,ground)
  await p.locator('#nearby.dropTarget').waitFor()
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await send('touchEnd')
  await clean()
  await slide(start,{x:20,y:16})
  await send('touchEnd')
  await clean()
  assert.deepEqual(await commands(),[])
  // Stylus drags may also produce a compatibility click after pointerup.
  const pen=(type:'mousePressed'|'mouseMoved'|'mouseReleased',at:Point)=>
    session.send('Input.dispatchMouseEvent',{type,...at,pointerType:'pen',button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1})
  await pen('mousePressed',start)
  await pen('mouseMoved',ground)
  await pen('mouseReleased',ground)
  assert.deepEqual(await commands(),dropped)
  await clean()
  // A mouse still uses native HTML drag-and-drop on hybrid devices.
  await p.locator(pack).dragTo(p.locator('#nearby h3'))
  assert.deepEqual(await commands(),dropped)
  await clean()
  // Scroll from a list surface, without handing any command to the game.
  const mid=await point('#backpack')
  await slide({x:mid.x,y:mid.y+72},{x:mid.x,y:mid.y-72})
  await send('touchEnd')
  await p.waitForFunction('document.querySelector("#backpack").scrollTop>0',null,{timeout:2500})
  assert.deepEqual(await commands(),[])
  assert.equal(await p.evaluate('window.scrollX+document.querySelector("#backpack").scrollLeft'),0)
  await clean()
  await p.close()
  console.log('Inventory touch OK',width,height)
}
async function checkDesktopDrops(page:Page){
  const list=page.locator('#nearby [data-item=drink] button:first-child')
  const near=await page.locator('#nearby').boundingBox(),pack=await page.locator('#backpack').boundingBox()
  const worn=await page.locator('.worn').boundingBox()
  assert.ok(near&&pack&&worn)
  const y=pack.y+pack.height/2
  const commands=()=>page.evaluate<Command[]>('readCommands()')
  const drag=async(x:number,y:number,highlight?:string)=>{
    const from=await list.boundingBox()
    assert.ok(from)
    await page.mouse.move(from.x+from.width/2,from.y+from.height/2)
    await page.mouse.down()
    await page.mouse.move(x,y,{steps:10})
    // Native Chromium DnD requires a second move at the destination.
    await page.mouse.move(x,y)
    const active=highlight?await page.locator(highlight).count():0
    await page.mouse.up()
    if(highlight)assert.equal(active,1)
  }
  const taken=[{op:'take',id:'stack',pickup:'drag'}]
  await drag(pack.x+pack.width/2,y,'#backpack.dropTarget')
  assert.deepEqual(await commands(),taken)
  await drag((near.x+near.width+pack.x)/2,y,'#backpack.dropTarget')
  assert.deepEqual(await commands(),taken)
  await drag(pack.x+pack.width+8,y,'#backpack.dropTarget')
  assert.deepEqual(await commands(),taken)
  await drag(worn.x+worn.width/2,worn.y+worn.height/2)
  assert.deepEqual(await commands(),[])
  await drag(pack.x+pack.width/2,pack.y+pack.height+8)
  assert.deepEqual(await commands(),[])
  await drag(near.x+near.width/2,y)
  assert.deepEqual(await commands(),[])
  assert.equal(await page.locator('.inventory.dragging,.dropTarget').count(),0)
}
try{
  const desktop=await browser.newPage({viewport:{width:1440,height:900}})
  await fixture(desktop)
  await checkMedicine(desktop)
  await checkDesktopDrops(desktop)
  await desktop.close()
  await check(360,780)
  await check(390,844)
  await check(844,390)
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
