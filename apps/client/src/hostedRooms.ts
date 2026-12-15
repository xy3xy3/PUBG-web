import {ARENA_CAPACITY, BR_CAPACITY, HOSTED_SEATS, HOSTED_MATCH_START_GRACE_MS, isBrMap, isBrTeamSize, mapId, type Config, type PeerClientPacket, type PeerServerPacket, type Room, type ServerPacket} from '@rift/game'
import {Arena, type ArenaSocket} from '../../server/src/arena.js'
import {PeerLink} from './peerLink.js'

export type HostedRequest = {role:'host'; config:Config} | {role:'guest'; code:string}
export type HostedStatus = {
  role: HostedRequest['role']
  code: string
  mode: 'connecting' | 'hosting' | 'direct' | 'relay' | 'mixed'
}
type Events = {
  packet:(message:ServerPacket)=>void
  changed:()=>void
  failed:(reason:string)=>void
}

// The same Arena wire format runs over local microtasks and remote ordered
// links. Control frames are deliberately not JSON (no gameplay packet type
// can accidentally be interpreted as a heartbeat).
class Endpoint implements ArenaSocket {
  readyState = 1
  private listeners: {
    message?:(data:string,binary:boolean)=>void
    pong?:()=>void
    close?:()=>void
    error?:()=>void
  } = {}

  constructor(private write:(text:string)=>void, private ended:()=>void, private buffered=()=>0) {}
  get bufferedAmount(){ return this.buffered() }
  on(event:'message'|'pong'|'close'|'error',handler:(data:string,binary:boolean)=>void){
    Object.assign(this.listeners,{[event]:handler})
  }
  receive(text:string){
    if(this.readyState!==1)return
    if(text==='!pong')this.listeners.pong?.()
    else this.listeners.message?.(text,false)
  }
  send(text:string){ if(this.readyState===1)this.write(text) }
  ping(){ this.send('!ping') }
  close(){
    if(this.readyState!==1)return
    this.readyState=3
    this.listeners.close?.()
    this.ended()
  }
  terminate(){ this.close() }
}

type Remote = {link:PeerLink; endpoint?:Endpoint}
const hello = JSON.stringify({type:'hello',token:''})
const validId=(id:string)=>typeof id==='string'&&/^[a-f0-9]{16}$/.test(id)
const validConfig=(c:Config)=>!!c&&typeof c==='object'&&['br','tdm','ffa','training'].includes(c.mode)&&
  (c.mode==='br'?isBrTeamSize(c.teamSize)&&(c.brMap===undefined||isBrMap(c.brMap)):
    c.brMap===undefined&&c.teamSize===(c.mode==='tdm'?5:1))&&
  ['easy','normal','hard'].includes(c.difficulty)&&
  typeof c.bots==='boolean'&&Number.isSafeInteger(c.seed)&&
  (c.arena===undefined||c.arena==='switchyard'||c.arena==='foundry')
// Roster changes may update bot settings, never the geometry or team slots.
const sameLayout=(a:Config,b:Config)=>a.mode===b.mode&&mapId(a)===mapId(b)&&a.teamSize===b.teamSize
function validRoom(room:Room,self:string){
  return typeof room.code==='string'&&/^[A-Z0-9]{6}$/.test(room.code)&&room.private===true&&room.managed===true&&
    validConfig(room.config)&&Number.isInteger(room.capacity)&&room.capacity>0&&room.capacity<=(room.config.mode==='br'?BR_CAPACITY:ARENA_CAPACITY)&&
    (room.countdown===null||Number.isInteger(room.countdown))&&
    Array.isArray(room.members)&&room.members.length<=HOSTED_SEATS&&room.members.length<=room.capacity&&
    room.members.some(m=>m.id===self)&&room.members.some(m=>m.id===room.host)&&
    room.members.every(m=>validId(m.id)&&typeof m.name==='string'&&m.name.length<=16&&
      Number.isInteger(m.team)&&m.team>=0&&m.team<room.capacity/room.config.teamSize)
}

export class HostedRoom {
  private signal?: WebSocket
  private peers = new Map<string,Remote>()
  private arena?: Arena
  private local?: Endpoint
  private roomCode = ''
  private self = ''
  private roomConfig?: Config
  private playerCount = 0
  private joined = false
  private registered = false
  private pump?: ReturnType<typeof setInterval>
  private watchdog?: ReturnType<typeof setInterval>
  private lastActivity = performance.now()
  private startupUntil = 0
  readyState = 0

  constructor(private request:HostedRequest, private name:string, private status:HostedStatus, private events:Events){}

  start(){
    const url = new URL('/peer',location.href)
    url.protocol = location.protocol==='https:'?'wss:':'ws:'
    const ws = this.signal = new WebSocket(url)
    ws.onopen = ()=>this.transmit(this.request.role==='host'?{kind:'host'}:{kind:'join',code:this.request.code})
    ws.onmessage = e=>{
      if(this.readyState===3)return
      try{this.receiveSignal(JSON.parse(e.data))}
      catch{this.fail('Invalid peer room response')}
    }
    ws.onclose = ()=>this.fail('Peer room disconnected')
    ws.onerror = ()=>this.fail('Peer service unavailable')
    this.watchdog=setInterval(()=>{
      const now=performance.now()
      if(now>=this.startupUntil&&now-this.lastActivity>15_000)this.fail('Peer room timed out')
    },1000)
  }

  private transmit(packet:PeerClientPacket){
    if(this.signal?.readyState===1)this.signal.send(JSON.stringify(packet))
  }

  private receiveSignal(packet:PeerServerPacket){
    if(packet.kind==='error')return this.fail(packet.message)
    if(packet.kind==='ready'){
      if(this.registered)return
      this.registered=true
      this.status.code=packet.code
      if(this.request.role==='host'){
        const arena=this.arena=new Arena(5,{hosted:true})
        // Deliver asynchronously: never reenter Arena from hello/room callbacks.
        this.local=new Endpoint(text=>queueMicrotask(()=>this.receive(text)),()=>this.fail('Host session ended'))
        arena.accept(this.local,'host')
        this.pump=setInterval(()=>arena.pump(),10)
        this.local.receive(hello)
      }else this.add('host')
    }else if(packet.kind==='joined'&&this.arena&&this.roomCode){
      this.add(packet.id)
    }else if(packet.kind==='left')this.drop(packet.id,false)
    else if('from' in packet)this.peers.get(packet.from)?.link.receive(packet)
  }

  private add(id:string){
    if(this.peers.has(id))return
    const host=this.request.role==='host'
    const link=new PeerLink({
      host,
      signal:packet=>this.transmit({...packet,to:id}),
      onOpen:()=>{
        if(this.arena){
          const endpoint=peer.endpoint=new Endpoint(
            text=>link.send(text),()=>this.drop(id),
            ()=>link.bufferedAmount+(link.path==='relay'?(this.signal?.bufferedAmount??0):0)
          )
          this.arena.accept(endpoint,'guest')
          // The short Arena code stays inside this established peer channel;
          // the opaque invitation is used only by the signaling service.
          link.send('!join:'+this.roomCode)
        }
        this.route()
      },
      onPath:()=>this.route(),
      onMessage:text=>host?peer.endpoint?.receive(text):this.receive(text),
      onClose:()=>this.drop(id)
    })
    const peer:Remote={link}
    this.peers.set(id,peer)
    link.start()
  }

  private drop(id:string,kick=true){
    const peer=this.peers.get(id)
    if(!peer)return
    this.peers.delete(id)
    peer.link.close()
    peer.endpoint?.close()
    if(this.readyState===3)return
    if(this.request.role==='guest')return this.fail('Host disconnected')
    if(kick)this.transmit({kind:'kick',to:id})
    this.route()
  }

  private route(){
    if(!this.joined||this.readyState===3)return
    const routes=new Set(Array.from(this.peers.values(),p=>p.link.path).filter(Boolean))
    const mode=routes.size>1?'mixed':routes.has('relay')?'relay':routes.has('direct')?'direct':'hosting'
    if(mode!==this.status.mode){
      this.status.mode=mode
      this.events.changed()
    }
  }

  private receive(text:string){
    if(this.readyState===3)return
    if(text==='!ping'){
      if(this.joined)this.lastActivity=performance.now()
      return this.send('!pong')
    }
    if(!this.arena&&!this.roomCode&&/^!join:[A-Z0-9]{6}$/.test(text)){
      this.roomCode=text.slice(6)
      return this.send(hello)
    }
    try{
      // Host-provided strings can reach HUD templates. Normal Arena strings
      // contain no markup or JSON escapes; a clipped astral name can end with
      // an unpaired high surrogate, which JSON.stringify safely escapes.
      if(!this.arena&&/[<>&'`]|\\(?!u[dD][89abAB][0-9a-fA-F]{2})/.test(text))return this.fail('Invalid host data')
      const packet:ServerPacket=JSON.parse(text)
      if(packet.type==='error'){
        if(typeof packet.message!=='string')return this.fail('Invalid host data')
        if(!this.joined)return this.fail(packet.message)
      }else if(packet.type==='hello'){
        if(this.readyState!==0||packet.resumed||!validId(packet.id))return this.fail('Invalid host handshake')
        this.self=packet.id
        this.readyState=1
        this.send(JSON.stringify(this.request.role==='host'
          ?{type:'create',name:this.name,config:this.request.config,private:true}
          :{type:'join',name:this.name,code:this.roomCode}))
      }else if(packet.type==='room'){
        if(!packet.room)return this.fail('Room closed or removed by host')
        if(!validRoom(packet.room,this.self)||this.roomCode&&packet.room.code!==this.roomCode||
           this.roomConfig&&!sameLayout(this.roomConfig,packet.room.config))
          return this.fail('Invalid host lobby')
        this.roomConfig=packet.room.config
        this.roomCode=packet.room.code
        this.joined=true
        this.route()
      }else if(packet.type==='state'||packet.type==='delta'){
        const frame=packet.type==='state'?packet.state:packet.delta
        const room=this.roomConfig
        const limit=room?.mode==='br'?(room.bots?BR_CAPACITY:HOSTED_SEATS):ARENA_CAPACITY
        if(!this.joined||!room||!Array.isArray(frame.players)||frame.players.length>limit||
           frame.config!==undefined&&(!validConfig(frame.config)||!sameLayout(room,frame.config))||
           !Number.isSafeInteger(packet.ack))
          return this.fail('Invalid host data')
        if(packet.type==='state'){
          if(!validConfig(packet.state.config)||!packet.state.players.some(p=>p.id===this.self))
            return this.fail('Invalid host data')
          if(!this.playerCount)this.startupUntil=performance.now()+HOSTED_MATCH_START_GRACE_MS
          this.playerCount=frame.players.length
        }else if(!this.playerCount||frame.players.length!==this.playerCount||
            packet.delta.unset?.some(([i,key])=>!Number.isInteger(i)||i<0||i>=this.playerCount||typeof key!=='string'))
          return this.fail('Invalid host delta')
        this.lastActivity=performance.now()
      }else if(packet.type!=='latency'||!Number.isFinite(packet.ping))return this.fail('Invalid host data')
      this.events.packet(packet)
    }catch{this.fail('Invalid host data')}
  }

  send(text:string){
    if(this.readyState===3)return
    if(this.local)queueMicrotask(()=>this.local?.receive(text))
    else this.peers.get('host')?.link.send(text)
  }

  private fail(message:string){
    if(this.readyState===3)return
    this.close()
    this.events.failed(message)
  }

  close(){
    if(this.readyState===3)return
    this.readyState=3
    clearInterval(this.watchdog)
    clearInterval(this.pump)
    for(const id of this.peers.keys())this.drop(id,false)
    this.local?.close()
    this.signal?.close()
  }
}
