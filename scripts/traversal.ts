// Run from the repository root: pnpm exec tsx scripts/traversal.ts
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, type Page } from 'playwright'
import { createServer } from 'vite'
import { ground, world, type Player, type State } from '@rift/game'
import { createArena } from '../apps/server/src/http.js'

type Frame = {
  time:number; x:number; y:number; z:number; motion:string; task:string
  pixels:number[]; jpeg:string
}
type Probe = Window & {
  rift:{state:State;me:Player;controls:{yaw:number}}
  trail:Frame[]
}
const out='playtest/traversal'
const chrome='/usr/bin/google-chrome'
const server=createArena()
server.server.listen(0,'127.0.0.1')
await once(server.server,'listening')
const address=server.server.address()
assert(address && typeof address!=='string')
const vite=await createServer({
  root:'apps/client',configFile:false,cacheDir:'../../node_modules/.vite-traversal',
  server:{
    host:'127.0.0.1',port:0,watch:null,hmr:false,
    proxy:{'/ws':{target:'ws://127.0.0.1:'+address.port,ws:true}}
  }
})
const browser=await chromium.launch({
  executablePath:process.env.CHROME??(existsSync(chrome)?chrome:undefined),
  args:['--enable-unsafe-swiftshader','--no-sandbox']
})
const errors:string[]=[]
const click=(p:Page,id:string)=>p.locator('[data-do="'+id+'"]:visible').first().click()

async function inspect(p:Page){
  return p.evaluate('rift.me') as Promise<Player>
}
async function wait(p:Page,condition:string){
  await p.waitForFunction('window.rift && ('+condition+')',undefined,{timeout:20000})
}

// Record from the render loop, not a later screenshot: a full vault can take
// only two frames on software WebGL. Sample just the 3D canvas, not its HUD.
async function observe(p:Page){
  await p.evaluate(()=>{
    const w=window as unknown as Probe
    const source=document.querySelector<HTMLCanvasElement>('#arena')!
    const canvas=document.createElement('canvas')
    canvas.width=384
    canvas.height=216
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!
    w.trail=[]
    function record(){
      const {me,state}=w.rift
      if(!me)return
      ctx.drawImage(source,0,0,canvas.width,canvas.height)
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data
      const pixels:number[]=[]
      for(let y=4;y<216;y+=8)for(let x=4;x<384;x+=8){
        const k=4*(384*y+x)
        pixels.push((data[k]+2*data[k+1]+data[k+2])>>2)
      }
      if(new Set(pixels).size>30){
        w.trail.push({x:me.x,y:me.y,z:me.z,time:state.time,motion:me.motion,task:me.task?.kind??'',
          pixels,jpeg:canvas.toDataURL('image/jpeg',.86)})
        if(w.trail.length>64)w.trail.shift()
      }
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
}

async function mark(p:Page){
  await p.evaluate('trail.length=0')
  await wait(p,'trail.length>=3')
  return p.evaluate('trail.at(-1)') as Promise<Frame>
}

async function verify(p:Page,name:string,before:Frame,predicate:(frame:Frame)=>boolean){
  const frames=await p.evaluate('trail.slice()') as Frame[]
  const candidates=frames.filter(f=>f.time>before.time && predicate(f))
  assert(candidates.length,name+' did not appear in a rendered frame')
  let peak=0,best=candidates[0]
  for(const f of candidates){
    const changed=f.pixels.filter((value,i)=>Math.abs(value-before.pixels[i])>16).length/f.pixels.length
    if(changed>peak){peak=changed;best=f}
  }
  assert(peak>.025,name+' had no visible motion')
  for(const [label,f] of [['before',before],['during',best]] as const){
    await writeFile(out+'/'+name+'-'+label+'.jpg',Buffer.from(f.jpeg.split(',')[1],'base64'))
  }
  console.log(name+': '+candidates.length+' motion frames, '+Math.round(peak*100)+'% changed samples')
}

// Fixture only: start on dry ground near an existing obstacle. No movement,
// action state, animation, collision, inventory or clock values are injected.
async function place(p:Page,x:number,z:number,yaw:number){
  await wait(p,'rift.me.motion==="ground" && !rift.me.task && Math.hypot(rift.me.vx,rift.me.vz)<.01')
  await p.evaluate(({x,y,z,yaw})=>{
    const {me,controls}=(window as unknown as Probe).rift
    Object.assign(me,{x,y,z})
    controls.yaw=yaw
  },{x,y:ground('training',x,z),z,yaw})
  return mark(p)
}

async function traversal(p:Page){
  const before=await mark(p)
  await p.keyboard.press('Space')
  await wait(p,'trail.some(f=>f.motion==="air") && rift.me.motion==="ground"')
  await verify(p,'jump',before,f=>f.motion==='air'&&f.y>before.y+.3)
  assert(Math.abs((await inspect(p)).y-before.y)<.01)

  const fences=world('training').boxes.filter(b=>b.kind==='fence' && b.d>b.w).sort((a,b)=>a.h-b.h)
  for(const [kind,box] of [['vault',fences[0]],['climb',fences[2]]] as const){
    assert(box)
    const start=await place(p,box.x-1.15,box.z,Math.PI/2)
    await p.keyboard.press('Space')
    await wait(p,'trail.some(f=>f.motion==="vault") && rift.me.motion==="ground" && !rift.me.task')
    await verify(p,kind,start,f=>f.motion==='vault' && f.task===kind && f.y>start.y+.2)
    const end=await inspect(p)
    assert(end.x>box.x+box.w/2+.3 && Math.abs(end.y-box.y)<.01,kind+' must clear the barrier')
  }

  const bank=await place(p,-15,-47,0)
  await p.keyboard.down('w')
  await wait(p,'rift.me.motion==="swim" && rift.me.z < -59')
  await p.keyboard.up('w')
  await verify(p,'swim',bank,f=>f.motion==='swim'&&f.z< -56)
  const surface=await mark(p)
  await p.keyboard.down('j')
  await wait(p,'rift.me.y < -2.7 && rift.me.air < 15')
  await p.keyboard.up('j')
  await wait(p,'rift.me.y > -1.4')
  await verify(p,'dive',surface,f=>f.motion==='swim'&&f.y< -2.5)
  await p.keyboard.down('s')
  await wait(p,'rift.me.z > -49 && rift.me.motion==="ground"')
  await p.keyboard.up('s')
  console.log('Swam back to dry ground')
}

async function interruptions(p:Page){
  assert.equal((await inspect(p)).hp,100)
  await p.evaluate('rift.me.hp=60')
  const initial=await inspect(p)
  await p.keyboard.press('h')
  await wait(p,'rift.me.task?.kind==="heal"')
  await p.keyboard.down('ShiftLeft')
  await p.keyboard.down('w')
  // Healing limits speed; holding sprint does not cancel it.
  await wait(p,'rift.me.task?.kind==="heal" && !rift.me.sprint && rift.me.vz<0')
  await p.keyboard.press('Backspace')
  await wait(p,'rift.me.sprint && !rift.me.task')
  await p.keyboard.up('w')
  await p.keyboard.up('ShiftLeft')
  await wait(p,'!rift.me.sprint')
  const cancelled=await inspect(p)
  assert.equal(cancelled.hp,initial.hp)
  assert.equal(cancelled.bag.bandage,initial.bag.bandage)
  await p.mouse.click(400,225)
  await wait(p,'rift.me.slots[1].ammo < '+initial.slots[1]!.ammo)
  const used=(await inspect(p)).slots[1]!.ammo
  await p.keyboard.press('r')
  await wait(p,'rift.me.task?.kind==="reload"')
  await p.keyboard.press('2')
  await wait(p,'rift.me.slot===2 && !rift.me.task')
  assert.equal((await inspect(p)).slots[1]!.ammo,used)
  await p.keyboard.press('g')
  await wait(p,'rift.me.slot===5 && rift.me.throwable==="smoke" && !rift.me.task')
  await p.mouse.down()
  await wait(p,'rift.me.task?.kind==="cook"')
  await p.keyboard.press('Backspace')
  await wait(p,'!rift.me.task')
  await p.mouse.up()
  assert.equal((await inspect(p)).bag.smoke,initial.bag.smoke)
  await p.keyboard.press('1')
  await wait(p,'rift.me.slot===1 && !rift.me.task')
  console.log('Interruptions: cancel heal and resume sprint, reload to slot switch, cancelled throw')
}

try {
  await mkdir(out,{recursive:true})
  await vite.listen()
  const p=await browser.newPage({viewport:{width:800,height:450}})
  p.on('pageerror',e=>errors.push(String(e)))
  await p.addInitScript('window.__name=value=>value')
  await p.goto(vite.resolvedUrls!.local[0])
  await wait(p,'rift.net.connected')
  await click(p,'settings')
  await click(p,'tab:Graphics')
  await click(p,'quality:low')
  await click(p,'close')
  await click(p,'mode:training')
  await click(p,'deploy')
  await wait(p,'rift.view==="match" && rift.state?.time>.6')
  await observe(p)
  await interruptions(p)
  await traversal(p)
  assert.deepEqual(errors,[])
  console.log('Traversal passed. Fixtures: an injury for healing, dry starting positions and facing at fences and shore.')
} finally {
  await browser.close()
  await vite.close()
  server.close()
}
