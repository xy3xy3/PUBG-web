import { randomBytes, randomInt } from 'node:crypto'
import { WebSocket } from 'ws'
import {
  ARENA_CAPACITY, createGame, forfeit, INTERPOLATION_TIME, isArena, makeDelta, mapId, neutral, NETWORK_HZ, SNAPSHOT_TICKS, step,
  type ClientPacket, type Config, type Input, type InputFrame,
  validKit, type StartingKit, type Member, type Room, type ServerPacket, type State
} from '@rift/game'
import { parseConfig, parseInput, parseName } from './validation.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const graceMs = 45_000
const interval = 1000 / NETWORK_HZ
const code = () => Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')

class Peer {
  id = randomBytes(8).toString('hex')
  token = randomBytes(24).toString('base64url')
  member: Member = { id: this.id, name: '', ready: false, team: 0, connected: true }
  match: Match | null = null
  kit?:StartingKit
  listing = false
  lastSeen = performance.now()
  pingAt = 0
  ping = 0
  forceFull = true
  ack = 0
  private queue: InputFrame[] = []
  private previous = neutral()
  private misses = 0

  constructor(public socket: WebSocket) {}

  send(packet: ServerPacket) {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(packet))
  }

  error(message: string) {
    this.send({type:'error', message})
  }

  reset() {
    this.previous = neutral()
    this.queue = []
    this.ack = this.misses = 0
    this.forceFull = true
  }

  // Only human-powered seats treat a rise on the forward axis as a tap.
  // Keep the ordinary movement queue and its limits unchanged elsewhere.
  private tapThreshold(state=this.match?.state) {
    if (!state) return
    const rider=state.players.find(p=>p.id===this.id)
    if (!rider?.car) return
    const kind=state.cars.find(c=>c.id===rider.car)?.kind
    if (kind==='bike') return .15
    if (kind==='raft' && rider.seat>0) return .42
  }

  enqueue(packet: InputFrame) {
    if (!Number.isSafeInteger(packet.seq) || packet.seq <= (this.queue.at(-1)?.seq ?? this.ack)) return
    const input = parseInput(packet.input)
    if (!input) return
    this.queue.push({ seq:packet.seq, input })
    // Under jitter, shed old continuous samples first. Collapsing two taps or a
    // press/release pair into one tick changes the result of the action machine.
    if (this.queue.length > 4) {
      const threshold=this.tapThreshold()
      const index = this.queue.findIndex(({input}, i) => {
        if (i === this.queue.length-1 || input.actions.length || input.commands.length || input.waypoint!==undefined || input.tactical) return false
        const last = i ? this.queue[i-1].input : this.previous
        if (threshold!==undefined && (last.moveZ>threshold)!==(input.moveZ>threshold)) return false
        return last.fire === input.fire && last.focusKey === input.focusKey
      })
      if (index >= 0) this.queue.splice(index, 1)
      else if (this.queue.length > 12) this.queue.shift()
    }
  }

  consume(state: State): Input {
    const frame = this.queue.shift()
    if (frame) {
      this.ack = frame.seq
      this.misses = 0
      // RTT is measured by this server. Include the remote interpolation delay.
      const lag = Math.min(.25, this.ping / 2000 + INTERPOLATION_TIME + this.queue.length / NETWORK_HZ)
      this.previous = { ...frame.input, lag, actions: [], commands: [],waypoint:undefined,tactical:undefined,seatRequest:undefined }
      return { ...frame.input, lag }
    }
    // WebSockets deliver late input in order. Coast through a brief gap rather
    // than applying that movement both speculatively and again on arrival.
    // Missing samples coast, but do not count as a physical key release.
    const movementGap=this.member.connected&&this.tapThreshold(state)!==undefined
    if (this.ack && ++this.misses <= 2 && this.member.connected) {
      const coast={ ...this.previous, moveX:0, moveZ:0, sprint:false, dive:false }
      if(movementGap)coast.movementGap=true
      return coast
    }
    const p = state.players.find(p => p.id === this.id)
    // A missing packet is not a deliberate release of a readied tool.
    const idle=neutral()
    if(movementGap)idle.movementGap=true
    if(p?.task?.kind==='meleeThrow'){
      if(this.member.connected&&this.misses<=NETWORK_HZ)idle.fire=!!p.task.held
      else idle.actions.push('cancel')
    }
    return { ...idle, yaw: p?.yaw ?? 0, pitch: p?.pitch ?? 0 }
  }
}

// Filter squad-only data on keyframes, reconnects and incremental snapshots.
function squadData(s:State,team:number){
  const markers:State['markers']={},tactics:State['tactics']={}
  for(const p of s.players){
    if(p.team!==team)continue
    if(s.markers[p.id])markers[p.id]=s.markers[p.id]
    if(s.tactics[p.id])tactics[p.id]=s.tactics[p.id]
  }
  return {markers,tactics}
}
const squadState=(s:State,team:number)=>({...s,...squadData(s,team)})

class Match {
  peers: Peer[] = []
  capacity: number
  state: State | null = null
  previous: State | null = null
  ticks = 0
  countdown: number | null = null
  deadline = 0
  finished = 0

  constructor(
    readonly code: string, readonly config: Config, public hidden: boolean,
    readonly managed: boolean, public host: string
  ) {
    this.capacity = isArena(config.mode) ? ARENA_CAPACITY : config.mode === 'br' ? 24 : 1
  }

  get room(): Room {
    return {
      code: this.code,
      private: this.hidden,
      managed: this.managed,
      config: this.config,
      capacity: this.capacity,
      host: this.host,
      members: this.peers.map(p => p.member),
      countdown: this.countdown
    }
  }

  get available() {
    return !this.state && this.peers.length < this.capacity
  }

  teamCount(team: number) {
    return this.peers.filter(p => p.member.team === team).length
  }

  assignTeam(): number {
    const { mode, teamSize, bots } = this.config
    let best = 0
    for (let i = 0; i < this.capacity / teamSize; i++) {
      if (mode === 'br' && bots && this.hidden && this.teamCount(i) < teamSize) return i
      if (this.teamCount(i) < this.teamCount(best)) best = i
    }
    return best
  }

  ready() {
    if (!this.peers.every(p => p.member.connected && p.member.ready)) return false
    return this.config.bots || this.config.mode === 'training' ||
      new Set(this.peers.map(p => p.member.team)).size > 1
  }

  sync() {
    const room = this.room
    for (const p of this.peers) p.send({ type: 'room', room })
  }

  sendState() {
    const state = this.state!
    const delta = this.previous && makeDelta(this.previous, state)
    for (const peer of this.peers) {
      if (!peer.member.connected) continue
      if (peer.socket.bufferedAmount > 192 * 1024 && state.phase !== 'over') {
        peer.forceFull = true
        continue
      }
      const { ack, ping } = peer
      const team=peer.member.team
      if (!delta || peer.forceFull) peer.send({ type:'state', ack, ping, state:squadState(state,team) })
      else peer.send({ type:'delta', ack, ping, delta:delta.markers||delta.tactics?{...delta,...squadData(state,team)}:delta })
      peer.forceFull = false
    }
    this.previous = structuredClone(state)
  }

  advance() {
    const state = this.state!
    const inputs: Record<string,Input> = {}
    for (const p of this.peers) inputs[p.id] = p.consume(state)
    step(state, inputs, 1 / NETWORK_HZ)
    if (++this.ticks % SNAPSHOT_TICKS === 0 || state.phase === 'over') this.sendState()
    return state.phase !== 'over'
  }
}

export class Arena {
  private rooms = new Map<string, Match>()
  private peers = new Map<string, Peer>()
  private clock = performance.now()

  constructor(private countdownSeconds = 5) {}

  accept(socket: WebSocket) {
    let user: Peer | undefined
    let resetAt = 0
    let requests = 0
    let controls = 0
    const timeout = setTimeout(() => socket.terminate(), 8000)
    socket.on('error', () => socket.terminate())
    socket.on('pong', () => {
      if (!user || user.socket !== socket || user.pingAt <= user.lastSeen) return
      user.lastSeen = performance.now()
      user.ping = Math.max(1, Math.round(user.lastSeen - user.pingAt))
      if (!user.match?.state) user.send({ type:'latency', ping:user.ping })
    })
    socket.on('message', (data, binary) => {
      if (binary) return socket.close(1003)
      const now = performance.now()
      if (now > resetAt) {
        resetAt = now + 1000
        requests = controls = 0
      }
      if (++requests > 100) return socket.close(1008)
      let msg: ClientPacket
      try { msg = JSON.parse(data.toString()) }
      catch { return socket.close(1007) }
      if (!msg || typeof msg.type !== 'string') return socket.close(1007)
      if (!user) {
        clearTimeout(timeout)
        if (msg.type !== 'hello') return socket.close(1008)
        user = this.hello(socket, msg.token)
        return
      }
      if (user.socket !== socket || (msg.type !== 'input' && ++controls > 12)) return
      this.action(user, msg)
    })
    socket.on('close', () => {
      clearTimeout(timeout)
      if (!user || user.socket !== socket) return
      if (!user.match) this.peers.delete(user.token)
      else {
        user.member.connected = false
        user.reset()
        user.lastSeen = performance.now()
        this.changed(user.match)
      }
    })
  }

  private hello(socket: WebSocket, token: string) {
    const prev = this.peers.get(token)
    const user = prev && prev.socket.readyState !== WebSocket.OPEN ? prev : new Peer(socket)
    user.socket = socket
    user.reset()
    user.lastSeen = performance.now()
    user.ping = 0
    user.pingAt = -Infinity
    user.member.connected = true
    this.peers.set(user.token, user)
    user.send({ type:'hello', id:user.id, token:user.token, resumed:!!user.match })
    if (user.match) {
      this.changed(user.match)
      if (user.match.state) {
        user.send({ type:'state', ack:0, ping:user.ping, state:squadState(user.match.state,user.member.team) })
      }
    }
    return user
  }

  private list(user: Peer) {
    const rooms = Array.from(this.rooms.values())
      .filter(m => !m.hidden && m.available && m.peers.some(p => p.member.connected))
      .slice(0, 60).map(m => m.room)
    user.send({ type:'rooms', rooms })
  }

  private refresh() {
    for (const p of this.peers.values()) if (p.listing && !p.match) this.list(p)
  }

  private changed(m: Match) {
    if (!m.state) {
      m.countdown = m.ready() ? this.countdownSeconds : null
      m.deadline = m.countdown === null ? 0 : performance.now() + m.countdown * 1000
      this.refresh()
    }
    m.sync()
  }

  private leave(p: Peer) {
    const m = p.match
    if (!m) return
    p.match = null
    p.reset()
    if (!p.member.connected) this.peers.delete(p.token)
    p.send({ type:'room', room:null })
    m.peers.splice(m.peers.indexOf(p), 1)
    const state=m.state
    const old = state?.players.find(x => x.id === p.id)
    if (state && old && state.phase !== 'over') {
      if (m.config.bots) old.bot = true
      else forfeit(state,old)
    }
    if (!m.peers.length) {
      this.rooms.delete(m.code)
      this.refresh()
    } else {
      if (m.host === p.id) m.host = (m.peers.find(v=>v.member.connected) ?? m.peers[0]).id
      this.changed(m)
      if (state?.phase==='over') m.sendState()
    }
  }

  private action(p: Peer, msg: ClientPacket) {
    const m = p.match
    switch (msg.type) {
      case 'list':
        p.listing = true
        return this.list(p)
      case 'unlist':
        p.listing = false
        return
      case 'leave':
        if (!m) return p.send({type:'room',room:null})
        return this.leave(p)
      case 'input':
        if (m?.state && m.state.phase !== 'over') p.enqueue(msg)
        return
      case 'promote':
      case 'remove':
      case 'visibility':
      case 'roster': {
        if (!m?.managed || m.host !== p.id) return p.error('Only the custom room host can do that')
        if (m.state) return p.error('Match already started')
        if (msg.type === 'roster') {
          if (typeof msg.bots !== 'boolean' || !['easy','normal','hard'].includes(msg.difficulty))
            return p.error('Invalid bot settings')
          if (m.config.bots === msg.bots && m.config.difficulty === msg.difficulty) return
          m.config.bots = msg.bots
          m.config.difficulty = msg.difficulty
          for (const v of m.peers) v.member.ready = false
          return this.changed(m)
        }
        if (msg.type === 'visibility') {
          if (typeof msg.private !== 'boolean') return p.error('Invalid room visibility')
          if (msg.private === m.hidden) return
          m.hidden = msg.private
        } else {
          const target = m.peers.find(v=>v.id===msg.id)
          if (!target || target === p) return p.error('Select another room member')
          if (msg.type === 'remove') {
            this.leave(target)
            return target.error('Removed from room by host')
          }
          if (!target.member.connected) return p.error('Member is disconnected')
          m.host = target.id
        }
        // Neither promotion nor visibility changes the ready check or its deadline.
        this.refresh()
        return m.sync()
      }
      case 'team':
        if (!m || m.state || msg.team === p.member.team) return
        if (!Number.isInteger(msg.team) || msg.team < 0 || msg.team >= m.capacity / m.config.teamSize ||
            m.teamCount(msg.team) >= m.config.teamSize) return p.error('Team unavailable')
        p.member.team = msg.team
        p.member.ready = false
        return this.changed(m)
      case 'ready':
        if (!m || m.state || typeof msg.value !== 'boolean') return
        if(msg.value&&validKit(msg.kit))p.kit=msg.kit
        if(p.member.ready===msg.value)return
        p.member.ready = msg.value
        return this.changed(m)
      case 'create':
      case 'quick':
      case 'join':
        if (m) return p.error('Leave your current room first')
        let target: Match | undefined
        if (msg.type === 'join') {
          if (typeof msg.code === 'string') target = this.rooms.get(msg.code.trim().toUpperCase())
          if (!target?.available) return p.error('Room not found, full or already in play')
        } else {
          const cfg = parseConfig(msg.config)
          if (!cfg) return p.error('Invalid game mode or arena')
          if (msg.type === 'quick') {
            target = Array.from(this.rooms.values()).find(r => !r.hidden && r.available &&
              r.config.mode === cfg.mode && mapId(r.config) === mapId(cfg) && r.config.teamSize === cfg.teamSize &&
              r.config.bots === cfg.bots && (!cfg.bots || r.config.difficulty === cfg.difficulty) &&
              r.peers.every(p => p.member.connected))
          }
          if (!target) {
            if (this.rooms.size >= 128) return p.error('Server full')
            let id = code()
            while (this.rooms.has(id)) id = code()
            target = new Match(id, cfg, msg.type === 'create' && msg.private === true, msg.type === 'create', p.id)
            this.rooms.set(id, target)
          }
        }
        p.member.name = parseName(msg.name)
        p.kit=msg.type==='quick'&&validKit(msg.kit)?msg.kit:undefined
        p.member.team = target.assignTeam()
        p.member.ready = msg.type === 'quick'
        p.listing = false
        target.peers.push(p)
        p.match = target
        this.changed(target)
    }
  }

  pump(now = performance.now()) {
    // Ignore long GC or suspend stalls instead of replaying a backlog in one burst.
    const ticks = Math.min(5, Math.floor((now - this.clock) / interval))
    if (ticks < 1) return
    this.clock = now - ((now - this.clock) % interval)
    for (const p of this.peers.values()) {
      if (!p.member.connected) {
        if (now - p.lastSeen > graceMs) {
          this.leave(p)
        }
      } else if (now - p.lastSeen > 12_000) p.socket.terminate()
      else if (p.pingAt <= p.lastSeen && now - p.pingAt > 2000 && p.socket.readyState === WebSocket.OPEN) {
        p.pingAt = now
        p.socket.ping()
      }
    }
    for (const room of this.rooms.values()) {
      if (!room.state) {
        if (room.countdown === null) continue
        const left = Math.max(0, Math.ceil((room.deadline - now) / 1000))
        if (left !== room.countdown) {
          room.countdown = left
          room.sync()
        }
        if (left === 0) {
          room.state = createGame(room.config, room.peers.map(p => ({
            id:p.id, name:p.member.name, team:p.member.team, kit:p.kit
          })))
          room.sendState()
          this.refresh()
        }
      } else if (room.state.phase === 'over') {
        room.finished ||= now
        if (now - room.finished > 180_000) for (const p of [...room.peers]) this.leave(p)
      } else for (let i = 0; i < ticks; i++) {
        if (!room.advance()) break
      }
    }
  }
}
