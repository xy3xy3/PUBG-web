// Two isolated browser profiles, real lobby, WebRTC, WS relay and Arena; no internet STUN.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createSocket} from 'node:dgram'
import {chromium,type Page} from 'playwright'
import {createServer} from 'vite'
import {neutral} from '@rift/game'
import {createArena} from '../apps/server/src/http.js'

async function wait(page:Page,condition:string){
  try{
    await page.waitForFunction(condition,null,{timeout:20_000})
  }catch(error){
    const status=await page.evaluate(`({
      view:window.rift?.view,mode:window.rift?.net.hosted?.mode,
      members:window.rift?.net.room?.members.length,
      phase:window.rift?.net.state?.phase,errors:document.querySelector('#toast')?.innerText
    })`)
    throw new Error('Waiting for '+condition+'; got '+JSON.stringify(status),{cause:error})
  }
}
const click=(page:Page,action:string)=>page.locator('[data-do="'+action+'"]:visible').first().click()
const app=createArena()
app.server.listen(0,'127.0.0.1')
await once(app.server,'listening')
const address=app.server.address()
assert(address && typeof address!=='string')
const proxy={target:'ws://127.0.0.1:'+address.port,ws:true}
// Minimal IPv4 STUN binding responder. Some test containers expose only
// loopback, which Chromium otherwise omits from unsolicited ICE candidates.
const stun=createSocket('udp4')
stun.on('message',(request,{port,address})=>{
  if(request.length<20 || request.readUInt16BE(0)!==1 || request.readUInt32BE(4)!==0x2112a442)return
  const reply=Buffer.alloc(32)
  request.copy(reply,4,4,20) // magic cookie and transaction id
  reply.writeUInt16BE(0x0101,0) // Binding Success Response
  reply.writeUInt16BE(12,2)
  reply.writeUInt16BE(0x0020,20) // XOR-MAPPED-ADDRESS
  reply.writeUInt16BE(8,22)
  reply[25]=1
  reply.writeUInt16BE(port^0x2112,26)
  address.split('.').forEach((n,i)=>reply[28+i]=Number(n)^request[4+i])
  stun.send(reply,port,address)
})
stun.bind(0,'127.0.0.1')
await once(stun,'listening')
process.env.VITE_PEER_STUN_URLS='stun:127.0.0.1:'+stun.address().port
const vite=await createServer({
  root:'apps/client',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false,proxy:{'/ws':{...proxy},'/peer':{...proxy}}}
})

async function scenario(noRtc:boolean){
  let relayInputs=0
  const errors:string[]=[]
  const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--disable-webgl','--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns']})
  const url=vite.resolvedUrls!.local[0]
  const open=async(guest:boolean,fragment='')=>{
    const page=await browser.newPage({viewport:{width:1152,height:820}})
    page.setDefaultTimeout(15_000)
    page.on('pageerror',error=>errors.push(error.message))
    if(guest)page.on('websocket',socket=>{
      if(new URL(socket.url()).pathname==='/peer')socket.on('framesent',({payload})=>{
        const packet=JSON.parse(payload.toString())
        if(packet.kind==='relay'&&packet.data.includes('"type":"input"'))relayInputs++
      })
    })
    if(guest && noRtc)await page.addInitScript('window.RTCPeerConnection=undefined')
    else await page.addInitScript(`
      window.links=[]
      window.RTCPeerConnection=class extends RTCPeerConnection{
        constructor(config){super(config);window.links.push(this)}
      }
    `)
    await page.goto(url+fragment)
    await wait(page,'window.rift?.net.connected')
    // Keep real lobby events. Skip only the transition into the GPU-heavy 3D
    // renderer: tick inputs explicitly and read the decoded authoritative state.
    await page.evaluate(`
      const net=rift.net, update=net.onChange
      net.onChange=()=>{if(!net.state)update()}
    `)
    return page
  }
  try{
    const host=await open(false)
    for(const action of ['rooms','createHosted','game:tdm','bots:false','createHostedNow'])await click(host,action)
    await wait(host,'rift.net.hosted?.role==="host" && rift.net.room?.private')
    const code=(await host.locator('#party .lobbyBar>b').innerText()).trim()
    assert.match(code,/^[A-Za-z0-9_-]{16}$/)
    const guest=await open(true,noRtc?'':'#peer='+code)
    if(noRtc){
      await click(guest,'rooms')
      await guest.locator('#code').fill(code)
    }else{
      assert.equal(await guest.locator('#code').inputValue(),code)
      assert.equal(new URL(guest.url()).hash,'')
    }
    assert.equal(await guest.locator('.roomListing').count(),0)
    await click(guest,'join')
    console.log('Joining',noRtc?'without WebRTC':'via WebRTC')
    const mode=noRtc?'relay':'direct'
    const peers=[host,guest]
    const both=(condition:string)=>Promise.all(peers.map(page=>wait(page,condition)))
    await both(`rift.net.room?.members.length===2 && document.querySelector('[data-peer-mode]')?.dataset.peerMode==='${mode}'`)
    await click(host,'manage')
    assert.equal(await host.locator('[data-do^="visibility:"],[data-do^="promote:"]').count(),0)
    await click(host,'manage')
    for(const page of peers)await click(page,'ready')
    await both("rift.net.state?.phase==='playing'")
    const guestId=await guest.evaluate('rift.net.id')
    const sendInput=async(yaw:number)=>{
      await guest.evaluate('rift.net.tick('+JSON.stringify({...neutral(),yaw})+')')
      await both(`rift.net.state?.players.length===2 && rift.net.state.players.some(p=>p.id===${JSON.stringify(guestId)} && Math.abs(p.yaw-${yaw})<0.001)`)
    }
    await sendInput(1.25)
    assert.equal(relayInputs,noRtc?1:0)
    if(!noRtc){
      // Prove both directions carried payload, not just an open peer connection.
      const transferred=await guest.evaluate(`(async()=>{
        const link=window.links.find(pc=>pc.connectionState==='connected')
        const stats=await link.getStats()
        return Array.from(stats.values()).some(s=>s.type==='data-channel'&&s.bytesReceived>0&&s.bytesSent>0)
      })()`)
      assert.equal(transferred,true)
      await guest.evaluate("window.links.forEach(pc=>pc.close())")
      await both("rift.net.hosted?.mode==='relay'")
      await sendInput(2.75)
      assert.ok(relayInputs>0)
      assert.equal(await guest.evaluate('rift.net.id'),guestId)
      console.log('WebRTC exchanged data; same guest inputs reached both players after mid-match failover')
    }else console.log('No WebRTC: invitation, roster, countdown, keyframe and inputs delivered via relay')

    await host.close()
    await wait(guest,'!rift.net.hosted && !rift.net.room && !rift.net.state && rift.net.connected')
    assert.equal(await guest.evaluate("sessionStorage.getItem('riftfall.reconnect')"),null)
    for(const action of ['rooms','create','createNow'])await click(guest,action)
    await wait(guest,'!rift.net.hosted && rift.net.room?.code.length===6')
    await click(guest,'leave')
    await wait(guest,'!rift.net.room && rift.net.connected')
    assert.deepEqual(errors,[])
    console.log('Host closed; guest returned to dedicated matchmaking and created/left a normal room')
  }finally{await browser.close()}
}

try{
  await vite.listen()
  await scenario(true)
  await scenario(false)
}finally{
  await vite.close()
  stun.close()
  app.close()
}
