import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium,type Page} from 'playwright'

const host=process.env.GAME_URL??'http://localhost:5173'
const chrome='/usr/bin/google-chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME??(existsSync(chrome)?chrome:undefined),args:['--enable-unsafe-swiftshader','--no-sandbox']})
const errors:string[]=[]

async function gestures(p:Page,inGame:boolean){
  const flags=await p.evaluate(()=>{
    const options={bubbles:true,cancelable:true}
    const target=document.querySelector('#overlay:not([hidden]) .modal')??document.querySelector('#arena:not([hidden]),#home:not([hidden]) #lobby')!
    const events=[
      new WheelEvent('wheel',{...options,deltaX:80,deltaY:1}),
      new TouchEvent('touchmove',options),
      new MouseEvent('contextmenu',options),
      new MouseEvent('auxclick',{...options,button:3}),
      new MouseEvent('auxclick',{...options,button:4})
    ]
    return [
      getComputedStyle(document.documentElement).overscrollBehavior==='none',
      getComputedStyle(target).touchAction==='none',
      ...events.map(event=>!target.dispatchEvent(event))
    ]
  })
  assert.deepEqual(flags,flags.map(()=>inGame))
}

async function mobileInput(p:Page){
  const session=await p.context().newCDPSession(p)
  const [stick,button]=await p.evaluate(()=>['#stick','[data-touch="ads"]'].map((selector,id)=>{
    const rect=document.querySelector(selector)!.getBoundingClientRect()
    return {id:id+1,x:rect.x+rect.width/2,y:rect.y+rect.height/2}
  }))
  type Point=typeof stick
  const send=(type:'touchStart'|'touchMove'|'touchCancel'|'touchEnd',...touchPoints:Point[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const look={id:3,x:530,y:135}
  const yaw=()=>p.evaluate<number>('rift.controls.yaw')
  const initial=await yaw()
  const edge={...look,x:839}
  await send('touchStart',edge)
  await send('touchMove',look)
  await send('touchEnd')
  assert.equal(await yaw(),initial)
  const moving={...stick,y:stick.y-64}
  await send('touchStart',stick)
  await send('touchStart',stick,look)
  await send('touchStart',stick,look,button)
  await send('touchMove',moving,{...look,x:look.x+50},button)
  await p.waitForFunction('rift.controls.stick.z>.9 && rift.controls.on("ads") && rift.controls.on("sprint")')
  assert.ok((await yaw())>initial)
  await send('touchCancel')
  const neutral='!rift.controls.stick.z && !rift.controls.on("ads") && !rift.controls.on("sprint") && !document.querySelector("#stick i").style.transform'
  await p.waitForFunction(neutral)
  await send('touchStart',stick)
  await send('touchMove',moving)
  await p.waitForFunction('rift.controls.stick.z>.9')
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await p.waitForFunction(neutral)
  await send('touchEnd')
}

async function check(mobile:boolean){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:720}
  const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,locale:'en-US'})
  p.on('pageerror',err=>errors.push(String(err)))
  await p.addInitScript('window.__name = value => value')
  await p.goto(host)
  const click=async(selector:string)=>{
    const button=p.locator(selector)
    if(mobile)await button.tap()
    else await button.click()
  }
  const fullscreen=async(area:string,enter:boolean)=>{
    const selector=area+' [data-do=fullscreen]'
    await click(selector)
    await p.waitForFunction(full=>!!document.fullscreenElement===full,enter)
    await p.locator(selector+'[title="'+(enter?'Exit':'Enter')+' fullscreen"]').waitFor()
  }
  await p.waitForSelector('#pilot.loaded')
  await gestures(p,false)
  await p.screenshot({path:'/tmp/gesture-lobby-'+mobile+'.png'})
  await fullscreen('header',true)
  await p.evaluate(()=>document.exitFullscreen())
  await p.waitForSelector('header [title="Enter fullscreen"]')
  await click('header [data-do=settings]')
  await click('[data-do="tab:Graphics"]')
  await click('[data-do="quality:low"]')
  await click('.heading [data-do=close]')
  await click('[data-do="mode:training"]')
  await click('[data-do=deploy]')
  await p.waitForFunction('rift.view==="match" && rift.state.time>.2',null,{timeout:60000})
  await p.waitForFunction(()=>{
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')!
    ctx.drawImage(document.querySelector<HTMLCanvasElement>('#arena')!,0,0,64,32)
    return new Set(ctx.getImageData(0,0,64,32).data).size>40
  })
  await gestures(p,true)
  await p.screenshot({path:'/tmp/gesture-match-'+mobile+'.png'})
  if(mobile){
    await p.setViewportSize({width:844,height:390})
    await fullscreen('#touchMenu',true)
    await p.screenshot({path:'/tmp/gesture-horizontal.png'})
    await mobileInput(p)
    await click('[data-touch="pause"]')
  }else{
    await p.keyboard.press('Escape')
  }
  await p.waitForSelector('.pause')
  await gestures(p,false)
  if(!mobile)await fullscreen('.heading',true)
  await fullscreen('.heading',false)
  if(mobile){
    await p.setViewportSize({width:844,height:270})
    await p.mouse.move(420,140)
    await p.mouse.wheel(0,160)
    await p.waitForFunction('document.querySelector(".modal").scrollTop>0')
  }
  await click('[data-do=leave]')
  await gestures(p,false)
  if(mobile){
    await p.mouse.move(420,140)
    await p.mouse.wheel(0,160)
    await p.waitForFunction('document.querySelector("#lobby").scrollTop>0')
    await p.setViewportSize(viewport)
  }
  await p.evaluate(()=>{document.documentElement.requestFullscreen=()=>Promise.reject(new Error('denied'))})
  await click('header [data-do=fullscreen]')
  assert.equal(await p.locator('#toast').textContent(),'Fullscreen unavailable')
  await p.close()
  console.log(mobile?'Touch gestures OK':'Desktop gestures OK')
}
try{
  await check(false)
  await check(true)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
