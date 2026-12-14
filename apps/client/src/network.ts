import {
  previewSandboxFlight, type SandboxCommand,
  NETWORK_HZ, INTERPOLATION_TIME, blendStance, applyDelta, predict, previewMotion, carPoint, seatPose,
  type Car, type ClientPacket, type Config, type Input, type InputFrame, type Player,
  type Room, type ServerPacket, type State, type Vec, type MatchKit
} from '@rift/game'
import {blendSlide} from './slideStep.js'
import {blendWing,vehicleSample} from './frames.js'
import type {HostedRoom,HostedRequest,HostedStatus} from './hostedRooms.js'

const storageKey = 'riftfall.reconnect'
const tick = 1 / NETWORK_HZ
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
const offset = (a: Vec, b: Vec) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z)
const blend = (a: Vec, b: Vec, t: number) => ({
  x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t)
})

export class Network {
  room: Room | null = null
  rooms: Room[] = []
  connected = false
  id = ''
  ping = 0
  onLatency = () => {}
  state: State | null = null
  onChange = () => {}
  onError = (_message: string) => {}
  hosted: HostedStatus | null = null
  private hostedKit?: MatchKit
  private loading?: ReturnType<typeof setTimeout>
  private socket?: WebSocket | HostedRoom
  private retry = 0
  private token = ''
  private seq = 0
  private pending: InputFrame[] = []
  private local?: Player
  private car?: Car
  private leaving = false
  private listing = false
  private history: State[] = []
  private epoch = 0
  private displayTime = -Infinity
  private correction = { x:0, y:0, z:0 }
  private lastSample?:number
  private renderTime = 0

  host(name:string,config:Config,kit?:MatchKit){
    void this.beginHosted(name,{role:'host',config},kit)
  }

  joinHosted(name:string,code:string,kit?:MatchKit){
    if(!/^[a-zA-Z0-9_-]{16}$/.test(code))return this.onError('Invalid peer invite')
    void this.beginHosted(name,{role:'guest',code},kit)
  }

  private async beginHosted(name:string,request:HostedRequest,kit?:MatchKit){
    if(this.room||this.hosted)return this.onError('Leave your current room first')
    const old=this.socket
    this.clear()
    this.connected=this.listing=this.leaving=false
    this.token=this.id=''
    this.retry=this.ping=0
    this.hostedKit=kit
    const status:HostedStatus={role:request.role,code:request.role==='host'?'':request.code,mode:'connecting'}
    this.hosted=status
    this.socket=undefined
    old?.close()
    this.loading=setTimeout(()=>this.endHosted('Peer room timed out'),15_000)
    this.onChange()
    try{
      // Keep the browser server/RTC chunk off the normal dedicated path.
      // A late import or old socket must never resurrect a canceled room.
      const {HostedRoom}=await import('./hostedRooms.js')
      if(this.hosted!==status)return
      clearTimeout(this.loading)
      const room=new HostedRoom(request,name,status,{
        packet:msg=>{ if(this.socket===room)this.receive(msg) },
        changed:()=>{ if(this.socket===room)this.onChange() },
        failed:reason=>{ if(this.socket===room)this.endHosted(reason) }
      })
      this.socket=room
      room.start()
    }catch{
      if(this.hosted===status)this.endHosted('Peer service unavailable')
    }
  }

  private endHosted(reason?:string){
    clearTimeout(this.loading)
    const room=this.socket
    this.socket=undefined
    this.hosted=null
    this.hostedKit=undefined
    this.connected=this.leaving=false
    this.token=this.id=''
    this.ping=0
    this.clear()
    room?.close()
    this.onChange()
    if(reason)this.onError(reason)
    this.connect()
  }

  connect() {
    if(this.hosted)return
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) return
    const url = new URL('/ws', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = this.socket = new WebSocket(url)
    socket.onopen = () => {
      if (this.socket !== socket) return
      this.token = sessionStorage.getItem(storageKey) ?? ''
      socket.send(JSON.stringify({ type:'hello', token:this.token }))
    }
    socket.onmessage = event => {
      if (this.socket === socket) this.receive(JSON.parse(event.data))
    }
    socket.onclose = () => {
      if (this.socket !== socket) return
      this.connected = false
      this.ping = 0
      window.setTimeout(() => { if(this.socket===socket)this.connect() }, Math.min(5000, 400 * 2 ** this.retry++))
      this.onChange()
    }
  }

  private send(packet: ClientPacket) {
    if (!this.connected || this.socket?.readyState !== WebSocket.OPEN) {
      this.onError('Connecting to match server')
      this.connect()
      return
    }
    this.socket.send(JSON.stringify(packet))
  }

  private clear() {
    this.pending = []
    this.seq = 0
    this.local = undefined
    this.car = undefined
    this.history = []
    this.displayTime = -Infinity
    this.lastSample = undefined
    this.correction = { x:0, y:0, z:0 }
    this.state = null
    this.room = null
  }

  private receive(msg: ServerPacket) {
    // A final snapshot (or even the first one) can cross leave in transit.
    if (this.leaving && (msg.type === 'state' || msg.type === 'delta' || msg.type === 'room' && msg.room)) return
    switch (msg.type) {
      case 'latency':
        this.ping = msg.ping
        return this.onLatency()
      case 'error': return this.onError(msg.message)
      case 'hello':
        this.id = msg.id
        this.connected = true
        this.retry = 0
        this.token = this.hosted ? '' : msg.token
        this.seq = 0
        this.pending = []
        if (!msg.resumed) {
          this.leaving = false
          if(!this.hosted)sessionStorage.removeItem(storageKey)
          this.clear()
        } else if (this.leaving) this.send({ type:'leave' })
        if(this.listing&&!msg.resumed)this.send({type:'list'})
        break
      case 'rooms':
        this.rooms = msg.rooms
        break
      case 'room':
        this.listing=false
        if (!msg.room) {
          this.leaving = false
          if(!this.hosted)sessionStorage.removeItem(storageKey)
          this.clear()
        } else if(!this.hosted)sessionStorage.setItem(storageKey, this.token)
        this.room = msg.room
        break
      case 'state':
      case 'delta': {
        const previous = this.state
        if (msg.type === 'delta' && !previous) return
        this.state = msg.type === 'state' ? msg.state : applyDelta(previous!, msg.delta)
        this.ping = msg.ping
        const arrival = performance.now()*.001 - this.state.time
        if (!previous || msg.type === 'state' || Math.abs(arrival - this.epoch) > .35) {
          this.epoch = arrival
          this.displayTime = this.state.time
          this.renderTime = this.state.time
          this.lastSample = undefined
          this.history = []
        } else this.epoch = mix(this.epoch, arrival, .1)
        this.history.push(this.state)
        if (this.history.length > 6) this.history.shift()
        this.pending = this.pending.filter(frame => frame.seq > msg.ack)
        const old = this.local
        const self = this.state.players.find(p => p.id === this.id)
        if (self) {
          // The snapshot is the next delta's immutable baseline; replay only into our copy.
          this.local = structuredClone(self)
          this.car = this.state.cars.find(c=>c.id===self.car)
          for (const frame of this.pending) this.predictLocal(frame.input)
          if (old?.alive && self.alive && self.deaths===old.deaths && this.lastSample!==undefined && self.motion === old.motion && old.car===this.local.car &&
              old.seat===this.local.seat && (!old.car||old.aim===this.local.aim) && offset(old, this.local) < 1.5) {
            this.correction.x += old.x - this.local.x
            this.correction.y += old.y - this.local.y
            this.correction.z += old.z - this.local.z
          } else this.correction = { x:0, y:0, z:0 }
        }
        if (previous?.phase === this.state.phase) return
      }
    }
    this.onChange()
  }

  list() {
    this.listing=true
    if(this.connected)this.send({ type:'list' })
    else this.connect()
  }
  unlist(){
    if(this.listing&&this.connected)this.send({type:'unlist'})
    this.listing=false
  }
  visibility(value:boolean){ this.send({type:'visibility',private:value}) }
  roster(bots:boolean,difficulty:Config['difficulty']){ this.send({type:'roster',bots,difficulty}) }
  member(type:'promote'|'remove',id:string){ this.send({type,id}) }
  create(name: string, config: Config, privateRoom: boolean, sandbox=false) {
    this.send({ type:'create', name, config, private:privateRoom, ...(sandbox?{sandbox:true as const}:{}) })
  }
  sandbox(command: SandboxCommand) {
    if (!this.hosted && !this.leaving && this.room?.sandbox && this.state?.phase==='playing')
      this.send({ type:'sandbox', ...command })
  }
  join(name: string, code: string) { this.send({ type:'join', name, code }) }
  quick(name: string, config: Config,kit:MatchKit) { this.send({ type:'quick', name, config,kit }) }
  ready(value: boolean,kit:MatchKit|undefined=this.hostedKit) { this.send({ type:'ready', value,kit }) }
  team(team: number) { this.send({ type:'team', team }) }
  leave() {
    if(this.hosted)return this.endHosted()
    if(!this.socket)return
    this.leaving = true
    sessionStorage.removeItem(storageKey)
    if (this.connected) this.send({ type:'leave' })
    this.clear()
    this.onChange()
  }

  private predictLocal(input: Input) {
    if (this.state?.phase === 'playing' && this.local?.alive) {
      if(this.state.sandbox?.flying.includes(this.id)){
        previewSandboxFlight(this.state,this.local,input,tick)
        return
      }
      const current = this.car
      const frame = current ? {
        ...this.state, cars:this.state.cars.map(c=>c.id===current.id ? current : c)
      } : this.state
      this.car = predict(frame, this.local, input, tick)
    }
  }

  tick(input: Input) {
    if (!this.connected || !this.state || this.state.phase === 'over' || this.pending.length > NETWORK_HZ) return
    const frame = { seq: ++this.seq, input }
    this.pending.push(frame)
    this.send({ type:'input', ...frame })
    const underCanopy=this.local?.motion==='chute'
    this.predictLocal(input)
    // Only a new predicted tick transfers heading. Replaying pending
    // inputs on a snapshot must not apply the same turn to the mouse again.
    if(underCanopy&&this.local?.alive&&this.local.motion!=='chute'&&!this.local.wing)
      return this.local.yaw-input.yaw
  }

  sample(remainder:number,now:number,input:Input): State | null {
    const state = this.state
    if (!state || !this.history.length || state.phase === 'over') return state
    const elapsed=this.lastSample===undefined?0:Math.max(0,(now-this.lastSample)*.001)
    // Animations run on the render clock, independent of 15 Hz snapshot arrivals.
    // Limit drift during packet loss, and ease back into sync after jitter.
    const estimate=now*.001-this.epoch
    const error=estimate-(this.renderTime+elapsed)
    if(this.lastSample===undefined||elapsed>.35){
      this.renderTime=state.time
      this.displayTime=state.time-INTERPOLATION_TIME
    }else{
      this.renderTime=Math.min(state.time+.15,this.renderTime+elapsed+Math.max(-elapsed*.08,Math.min(elapsed*.08,error)))
    }
    // Advance on one monotonic server timeline. Restarting a tween on every
    // packet freezes actors after a late snapshot and jumps them on early ones.
    const target = this.renderTime - INTERPOLATION_TIME
    this.displayTime = Math.min(state.time, Math.max(this.displayTime, target))
    const frames = this.history
    while (frames[1] && frames[1].time <= this.displayTime) frames.shift()
    const prev = frames[0], next = frames[1] ?? prev
    const t = next.time<=prev.time ? 0 : Math.max(0,(this.displayTime-prev.time)/(next.time-prev.time))
    const decay = Math.exp(-elapsed/.055)
    this.lastSample = now
    this.correction.x *= decay
    this.correction.y *= decay
    this.correction.z *= decay
    const local=this.local
    const alpha=Math.min(1,Math.max(0,remainder/tick))
    let preview: {actor:Player;car?:Car} | undefined
    if(local?.alive&&local.motion!=='plane'&&!(local.car&&local.seat)&&state.phase==='playing'&&this.connected&&this.pending.length<=NETWORK_HZ&&alpha>0){
      if(state.sandbox?.flying.includes(this.id)){
        const actor={...local}
        previewSandboxFlight(state,actor,input,tick)
        preview={actor}
      }else preview=previewMotion(state,local,input,tick,this.car)
    }
    const cars = state.cars.map((c,i) => {
      if (this.car && c.id===this.car.id && local?.seat===0) {
        const q=this.car,b=preview?.car??q
        return {...q,x:mix(q.x,b.x,alpha)+this.correction.x,y:mix(q.y,b.y,alpha)+this.correction.y,
          z:mix(q.z,b.z,alpha)+this.correction.z,yaw:turn(q.yaw,b.yaw,alpha),speed:mix(q.speed,b.speed,alpha),
          roll:mix(q.roll??0,b.roll??0,alpha),pitch:mix(q.pitch??0,b.pitch??0,alpha),
          flip:mix(q.flip??0,b.flip??0,alpha),steer:mix(q.steer??0,b.steer??0,alpha)}
      }
      const a = vehicleSample(prev.cars,c,i), b = vehicleSample(next.cars,c,i)
      return a && b ? { ...c, ...blend(a,b,t), yaw:turn(a.yaw,b.yaw,t),
        flip:c.flip?mix(a.flip??0,b.flip??0,t):0,roll:mix(a.roll??0,b.roll??0,t),pitch:mix(a.pitch??0,b.pitch??0,t) } : c
    })
    const plane=blend(prev.plane,next.plane,t)
    const players = state.players.map((p, i) => {
      if (local && p.id === this.id) {
        if(local.motion==='plane')return {...local,x:plane.x,y:plane.y,z:plane.z}
        if(local.car&&local.seat>0){
          const c=cars.find(v=>v.id===local.car)
          if(c){
            const {eyeX,eyeY,forward}=seatPose(local.seat,local.aim!=='hip',local.yaw-c.yaw,c.kind)
            const at=carPoint(c,eyeX,eyeY,forward)
            return {...local,x:at.x,y:at.y-1.66,z:at.z}
          }
        }
        const q=preview?.actor??local
        return {...local,...blendWing(local,q,alpha),...blendStance(local,q,alpha),...blendSlide(local,q,alpha),
          x:mix(local.x,q.x,alpha)+this.correction.x,y:mix(local.y,q.y,alpha)+this.correction.y,
          z:mix(local.z,q.z,alpha)+this.correction.z,lean:mix(local.lean,q.lean,alpha)}
      }
      const a = prev.players[i], b = next.players[i]
      if (a?.id!==p.id || b?.id!==p.id) return p
      if (a.alive !== p.alive || a.deaths !== p.deaths || a.car!==p.car || a.seat!==p.seat || offset(a, b) > 6) return p
      if(a.motion!==p.motion&&(a.wing||p.wing))return p
      return { ...p, ...blend(a,b,t), ...blendWing(a,b,t),...blendStance(a,b,t,p),...blendSlide(a,b,t,p),yaw:turn(a.yaw,b.yaw,t), pitch:mix(a.pitch,b.pitch,t), lean:mix(a.lean,b.lean,t) }
    })
    return { ...state, time:this.renderTime, players, cars, plane }
  }
}
