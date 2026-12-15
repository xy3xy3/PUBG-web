import { OPEN, type ArenaSocket } from './transport.js'
import {
  createSandboxGame, removeSandboxPlayer, sandboxPlayer, setSandboxFlight, sandboxFlying,
  sandboxLift, sandboxCounts, spawnSandbox, clearSandboxSpawns,
  ARENA_CAPACITY, BR_CAPACITY, HOSTED_SEATS, HOSTED_MATCH_START_GRACE_MS, createGame, forfeit, hasRoadEngine, INTERPOLATION_TIME, isArena, isDuel, duelObserver, mapId, neutral, NETWORK_HZ, SNAPSHOT_TICKS, step,
  type Car, type ClientPacket, type Config, type Input, type InputFrame,
  validKit, type MatchKit, type Member, type Room, type ServerPacket, type State
} from '@rift/game'
import { parseConfig, parseInput, parseName } from './validation.js'
import {broadcast,squadState} from './broadcast.js'

export type { ArenaSocket } from './transport.js'

const utf8 = new TextEncoder()
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const graceMs = 45_000
const interval = 1000 / NETWORK_HZ
// Road ignition and launch pre-load use distinct forward thresholds.
const roadBand = (z:number) => z >= .95 ? 2 : z >= .45 ? 1 : 0
const tapThreshold = (kind:Car['kind'], seat=0) =>
  kind==='bike' ? .15 : kind==='raft'&&seat>0 ? .42 : undefined
const discrete = (i:Input) =>
  i.actions.length || i.commands.length || i.seatRequest!==undefined || i.waypoint!==undefined || i.tactical
const steerDirection = (x:number) => x < -.1 ? -1 : x > .1 ? 1 : 0
// Web Crypto is available on Node 24 and in the browser. Each of the 32
// characters is equally likely; 24 token bytes need no base64 padding.
const randomBytes = (n:number) => crypto.getRandomValues(new Uint8Array(n))
const code = () => Array.from(randomBytes(6), byte => alphabet[byte % alphabet.length]).join('')

class Peer {
  id = Array.from(randomBytes(8), byte => byte.toString(16).padStart(2,'0')).join('')
  token = btoa(String.fromCharCode(...randomBytes(24))).replaceAll('+','-').replaceAll('/','_')
  member: Member = { id: this.id, name: '', ready: false, team: 0, connected: true }
  match: Match | null = null
  kit?:MatchKit
  listing = false
  lastSeen = performance.now()
  pingAt = 0
  ping = 0
  forceFull = true
  ack = 0
  private queue: InputFrame[] = []
  private previous = neutral()
  private misses = 0
  private sandboxBudget=8
  private sandboxAt=0

  // Bound placement searches separately from movement traffic. Reconnects
  // retain the same peer and budget, so there is no second startup burst.
  sandboxAction(){
    const now=performance.now()
    this.sandboxBudget=Math.min(8,this.sandboxBudget+(now-this.sandboxAt)*.006)
    this.sandboxAt=now
    if(this.sandboxBudget<1)return false
    this.sandboxBudget--
    return true
  }

  constructor(public socket: ArenaSocket) {}

  send(packet: ServerPacket) {
    if (this.socket.readyState === OPEN) this.socket.send(JSON.stringify(packet))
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

  enqueue(packet: InputFrame) {
    if (!Number.isSafeInteger(packet.seq) || packet.seq <= (this.queue.at(-1)?.seq ?? this.ack)) return
    const input = parseInput(packet.input)
    if (!input) return
    this.queue.push({ seq:packet.seq, input })
    // Under jitter, shed old continuous samples first. Collapsing two taps or a
    // press/release pair into one tick changes the result of the action machine.
    if (this.queue.length > 4) {
      const state=this.match?.state
      const player=state?.players.find(p=>p.id===this.id)
      const car=player?.car?state?.cars.find(c=>c.id===player.car):undefined
      const threshold=tapThreshold(car?.kind,player?.seat)
      // The passenger can switch to the driver seat within this very burst.
      const road=car&&hasRoadEngine(car)
      const steering=player?.alive&&player.motion==='chute'
      const index = this.queue.findIndex(({input}, i) => {
        if (i === this.queue.length-1 || discrete(input)) return false
        const last = i ? this.queue[i-1].input : this.previous
        if (threshold!==undefined && (last.moveZ>threshold)!==(input.moveZ>threshold)) return false
        if (road && (roadBand(last.moveZ)!==roadBand(input.moveZ)||last.brake!==input.brake||last.sprint!==input.sprint)) return false
        // Keep signed taps, releases and direct reversals, but not each
        // analog variation while steering the same way.
        if (steering && steerDirection(last.moveX)!==steerDirection(input.moveX)) return false
        return last.fire === input.fire && last.focusKey === input.focusKey
      })
      if (index >= 0) this.queue.splice(index, 1)
      else if (this.queue.length > 12) {
        // At the hard cap prefer shedding a movement edge to losing a
        // one-shot seat choice. Never allow discrete input to grow the queue.
        const edge=this.queue.findIndex(({input},i)=>i<this.queue.length-1&&!discrete(input))
        this.queue.splice(Math.max(0,edge),1)
      }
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
    const p=state.players.find(p=>p.id===this.id)
    const car=p?.car?state.cars.find(c=>c.id===p.car):undefined
    const movementGap=this.member.connected&&car&&
      (tapThreshold(car.kind,p?.seat)!==undefined||p?.seat===0&&hasRoadEngine(car))
    if (this.ack && ++this.misses <= 2 && this.member.connected) {
      const coast={ ...this.previous, moveX:0, moveZ:0, sprint:false, dive:false }
      // Flight reuses held brake and dive as the up and down axes. Neither
      // should persist through missing samples, including disconnection.
      if(this.match?.sandbox && sandboxFlying(state,this.id))coast.brake=false
      if(movementGap)coast.movementGap=true
      return coast
    }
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

class Match {
  peers: Peer[] = []
  capacity: number
  state: State | null = null
  previous: State | null = null
  ticks = 0
  countdown: number | null = null
  deadline = 0
  finished = 0
  hostedStartupUntil = 0
  lobbyDirty = false

  constructor(
    readonly code: string, readonly config: Config, public hidden: boolean,
    readonly managed: boolean, public host: string, readonly sandbox=false
  ) {
    this.capacity = sandbox ? 4 : isDuel(config) ? 4 : isArena(config.mode) ? ARENA_CAPACITY : config.mode === 'br' ? BR_CAPACITY : 1
  }

  get room(): Room {
    return {
      code: this.code,
      private: this.hidden,
      managed: this.managed,
      ...(this.sandbox ? { sandbox:true as const } : {}),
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
    if (isDuel(this.config)) {
      const players=this.peers.filter(p=>!duelObserver(this.config,p.member.team))
      return players.length===2 && players.every(p=>p.member.connected&&p.member.ready)
    }
    if (!this.peers.every(p => p.member.connected && p.member.ready)) return false
    return this.sandbox || this.config.bots || this.config.mode === 'training' ||
      new Set(this.peers.map(p => p.member.team)).size > 1
  }

  sync() {
    this.lobbyDirty=false
    // A full lobby shares one payload across all seats.
    const text=JSON.stringify({type:'room',room:this.room} satisfies ServerPacket)
    for (const p of this.peers) if (p.socket.readyState === OPEN) p.socket.send(text)
  }

  sendState() {
    const state=this.state!
    if(this.sandbox){
      state.sandbox={flying:this.peers.filter(p=>sandboxFlying(state,p.id)).map(p=>p.id),counts:sandboxCounts(state)}
      // Player patches are positional. A newly created NPC, cleanup, or a
      // departing friend changes the roster, so restart with one keyframe.
      const last=this.previous?.players
      if(last&&(last.length!==state.players.length||last.some((p,i)=>p.id!==state.players[i].id)))
        this.previous=null
    }
    this.previous=broadcast(this.previous,state,this.peers)
  }

  advance() {
    const state = this.state!
    const inputs: Record<string,Input> = {}
    for (const p of this.peers) {
      const input=inputs[p.id]=p.consume(state)
      if(this.sandbox && sandboxFlying(state,p.id))
        sandboxLift(state,Number(!!input.brake)-Number(input.dive),p.id)
    }
    step(state, inputs, 1 / NETWORK_HZ)
    if (++this.ticks % SNAPSHOT_TICKS === 0 || state.phase === 'over') this.sendState()
    return state.phase !== 'over'
  }
}

export class Arena {
  private rooms = new Map<string, Match>()
  private peers = new Map<string, Peer>()
  private clock = performance.now()

  private owner?: ArenaSocket

  constructor(private countdownSeconds = 5, private options: { hosted?: boolean } = {}) {}

  // The host role is assigned by the local bridge, never by a peer packet.
  // Hosted rooms have one authority for their lifetime; there is no migration.
  accept(socket: ArenaSocket, role?: 'host' | 'guest') {
    if (this.options.hosted && role === 'host') {
      if (this.owner) return socket.terminate()
      this.owner = socket
    }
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
      if (socket.readyState !== OPEN) return
      if (binary) return socket.close(1003)
      const now = performance.now()
      if (now > resetAt) {
        resetAt = now + 1000
        requests = controls = 0
      }
      if (++requests > 100) return socket.close(1008)
      let msg: ClientPacket
      const frame = data.toString()
      // Data channels do not inherit the ws server's 4096-byte limit.
      if (frame.length > 4096 || (frame.length > 1365 && utf8.encode(frame).length > 4096))
        return socket.close(1009)
      try { msg = JSON.parse(frame) }
      catch { return socket.close(1007) }
      if (!msg || typeof msg.type !== 'string') return socket.close(1007)
      if (!user) {
        clearTimeout(timeout)
        if (msg.type !== 'hello') return socket.close(1008)
        if (this.options.hosted && this.peers.size >= HOSTED_SEATS) return socket.close(1008)
        user = this.hello(socket, msg.token)
        return
      }
      if (user.socket !== socket) return
      // Leaving after a burst of placement clicks must still release the
      // sandbox seat. Other controls and the total packet cap stay intact.
      if (msg.type !== 'input' && ++controls > 12 && !(msg.type==='leave' && user.match?.sandbox)) return
      this.action(user, msg)
    })
    socket.on('close', () => {
      clearTimeout(timeout)
      if (!user || user.socket !== socket) return
      if (this.options.hosted) {
        user.member.connected = false
        this.peers.delete(user.token)
        this.leave(user)
        return
      }
      if (!user.match) this.peers.delete(user.token)
      else {
        user.member.connected = false
        user.reset()
        user.lastSeen = performance.now()
        this.changed(user.match)
      }
    })
  }

  private hello(socket: ArenaSocket, token: string) {
    const prev = this.options.hosted ? undefined : this.peers.get(token)
    const user = prev && prev.socket.readyState !== OPEN ? prev : new Peer(socket)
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
        user.send({ type:'state', ack:0, ping:user.ping, state:squadState(user.match.state,user.member.team,user.id) })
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
      // Coalesce join/ready bursts in crowded lobbies. Authoritative checks
      // stay synchronous; publish the final roster before any game frame.
      if(m.peers.length>ARENA_CAPACITY){
        m.lobbyDirty=true
        return
      }
      this.refresh()
    }
    m.sync()
  }

  private leave(p: Peer) {
    const m = p.match
    if (!m) return
    if (this.options.hosted && p.socket === this.owner) {
      this.rooms.delete(m.code)
      for (const member of m.peers) {
        member.match = null
        member.reset()
        member.send({ type:'room', room:null })
      }
      return
    }
    p.match = null
    p.reset()
    if (!p.member.connected) this.peers.delete(p.token)
    p.send({ type:'room', room:null })
    m.peers.splice(m.peers.indexOf(p), 1)
    const state=m.state
    const old = state?.players.find(x => x.id === p.id)
    if (state && old && state.phase !== 'over') {
      if (m.sandbox) removeSandboxPlayer(state,p.id)
      else if (m.config.bots) old.bot = true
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
    if (this.options.hosted) {
      const owner = p.socket === this.owner
      if (msg.type === 'quick' || msg.type === 'promote' || msg.type === 'visibility' ||
          (msg.type === 'create' && !owner) || (msg.type === 'join' && owner))
        return p.error('Unavailable in a hosted room')
    }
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
      case 'sandbox': {
        // Never trust a supplied player/room ID or the snapshot's HUD data.
        const s=m?.state
        if (!m?.sandbox || !m.managed || !m.hidden || this.options.hosted ||
            !s || s.phase!=='playing' || !sandboxPlayer(s,p.id))
          return p.error('Sandbox unavailable')
        if(!p.sandboxAction())return p.error('Too many sandbox actions')
        if(msg.op==='flight'){
          if(typeof msg.enabled!=='boolean'||!setSandboxFlight(s,msg.enabled,p.id))
            return p.error('Cannot fly here')
          return
        }
        if(m.host!==p.id)return p.error('Only the sandbox host can do that')
        if(msg.op==='clear')return clearSandboxSpawns(s)
        if(msg.op!=='spawn'||!spawnSandbox(s,msg.request,p.id))return p.error('Cannot place here')
        return
      }
      case 'input':
        if (m?.state && m.state.phase !== 'over' && !duelObserver(m.config,p.member.team)) p.enqueue(msg)
        return
      case 'promote':
      case 'remove':
      case 'visibility':
      case 'roster': {
        if (!m?.managed || m.host !== p.id) return p.error('Only the custom room host can do that')
        if (m.state) return p.error('Match already started')
        if (m.sandbox && (msg.type === 'roster' || msg.type === 'visibility'))
          return p.error('Sandbox settings are fixed')
        if (isDuel(m.config) && (msg.type === 'roster' || msg.type === 'visibility'))
          return p.error('Duel settings are fixed')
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
            target.error('Removed from room by host')
            // Evict the guest's link even if they ignore the room:null frame.
            if (this.options.hosted) target.socket.close(1000)
            return
          }
          if (!target.member.connected) return p.error('Member is disconnected')
          m.host = target.id
        }
        // Neither promotion nor visibility changes the ready check or its deadline.
        this.refresh()
        return m.sync()
      }
      case 'team':
        if (!m || m.state || m.sandbox || isDuel(m.config) || msg.team === p.member.team) return
        if (!Number.isInteger(msg.team) || msg.team < 0 || msg.team >= m.capacity / m.config.teamSize ||
            m.teamCount(msg.team) >= m.config.teamSize) return p.error('Team unavailable')
        p.member.team = msg.team
        p.member.ready = false
        return this.changed(m)
      case 'ready':
        if (!m || m.state || duelObserver(m.config,p.member.team) || typeof msg.value !== 'boolean') return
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
          const sandbox=msg.type==='create'&&msg.sandbox===true
          if ('sandbox' in msg && (msg.type!=='create' || !sandbox || this.options.hosted || cfg.mode!=='br' || msg.private!==true))
            return p.error('Sandbox needs a private server room')
          if (sandbox) {
            cfg.teamSize=4
            cfg.bots=false
          }
          if (isDuel(cfg) && (this.options.hosted || msg.type!=='create' || msg.private!==true))
            return p.error('Duels need a private server room')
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
            target = new Match(id, cfg, !!this.options.hosted || (msg.type === 'create' && msg.private === true), msg.type === 'create', p.id, sandbox)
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
      } else if (now - p.lastSeen > 12_000 && now >= (p.match?.hostedStartupUntil ?? 0)) p.socket.terminate()
      else if (p.pingAt <= p.lastSeen && now - p.pingAt > 2000 && p.socket.readyState === OPEN) {
        p.pingAt = now
        p.socket.ping()
      }
    }
    for (const room of this.rooms.values()) {
      if (!room.state) {
        if(room.lobbyDirty){
          room.sync()
          this.refresh()
        }
        if (room.countdown === null) continue
        const left = Math.max(0, Math.ceil((room.deadline - now) / 1000))
        if (left !== room.countdown) {
          room.countdown = left
          room.sync()
        }
        if (left === 0) {
          const humans=room.peers.map(p => ({
            id:p.id, name:p.member.name, team:p.member.team, kit:p.kit
          }))
          room.state = room.sandbox ? createSandboxGame(room.config,humans) : createGame(room.config,humans)
          if(this.options.hosted)room.hostedStartupUntil=now+HOSTED_MATCH_START_GRACE_MS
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
