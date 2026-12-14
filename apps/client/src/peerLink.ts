import type {PeerSignal} from '@rift/game'

export type PeerPath = 'direct' | 'relay'
interface LinkOptions {
  host:boolean
  signal:(message:PeerSignal)=>void
  onOpen:(path:PeerPath)=>void
  onMessage:(text:string)=>void
  onClose:()=>void
  onPath?:(path:PeerPath)=>void
  iceServers?:RTCIceServer[]
  timeoutMs?:number
}

const chunk = 12 * 1024
const limit = (host:boolean) => (host ? 512 : 8) * 1024
const byteLength = (s:string) => /^[\x00-\x7F]*$/.test(s) ? s.length : new TextEncoder().encode(s).length

// An explicit empty value is useful on a LAN. Never ship TURN credentials.
function stunServers():RTCIceServer[] {
  const urls:string = import.meta.env?.VITE_PEER_STUN_URLS ?? 'stun:stun.l.google.com:19302'
  return urls.split(',').map(s=>s.trim()).filter(s=>/^stuns?:/i.test(s)).map(urls=>({urls}))
}

// One ordered stream per guest. The rendezvous socket stays connected for
// room lifetime, but carries game data only after a one-way switch to relay.
export class PeerLink {
  private pc?:RTCPeerConnection
  private channel?:RTCDataChannel
  private route?:PeerPath
  private started = false
  private closed = false
  private deadline?:ReturnType<typeof setTimeout>
  private watchdog?:ReturnType<typeof setTimeout>
  private negotiation = Promise.resolve()
  private candidates:RTCIceCandidateInit[] = []
  private sent = 0
  private received = 0
  private pending = new Map<number,{frame:string; bytes:number}>()
  private pendingBytes = 0
  private partial = ''
  private partialBytes = 0

  constructor(private options:LinkOptions) {}

  get readyState() { return this.closed ? 3 : this.route ? 1 : 0 }
  get path() { return this.route }
  get bufferedAmount() { return this.channel?.bufferedAmount ?? 0 }

  start() {
    if (this.started || this.closed || this.route) return
    this.started = true
    try {
      const pc = this.pc = new RTCPeerConnection({iceServers:this.options.iceServers ?? stunServers()})
      this.deadline = setTimeout(()=>this.fallback(), this.options.timeoutMs ?? 5000)
      pc.onicecandidate = ({candidate})=>{
        if (candidate && this.pc === pc) this.signal({kind:'ice',candidate:candidate.toJSON()})
      }
      pc.onconnectionstatechange = pc.oniceconnectionstatechange = ()=>{
        const failed = (state:string)=>state==='failed'||state==='disconnected'||state==='closed'
        if (this.pc === pc && (failed(pc.connectionState)||failed(pc.iceConnectionState))) this.fallback()
      }
      if (this.options.host) {
        this.bind(pc.createDataChannel('rift-v1',{ordered:true}))
        this.negotiation = this.describe(pc,'offer').catch(()=>this.fallback())
      } else {
        pc.ondatachannel = ({channel})=>{
          if (this.pc === pc && !this.channel && channel.label==='rift-v1' && channel.ordered &&
              channel.maxRetransmits===null && channel.maxPacketLifeTime===null) this.bind(channel)
          else channel.close()
        }
      }
    } catch {
      this.fallback()
    }
  }

  receive(message:PeerSignal) {
    if (this.closed) return
    if (message.kind === 'fallback') return this.fallback(false)
    if (message.kind === 'relay') {
      if (typeof message.data!=='string' || byteLength(message.data)>limit(!this.options.host)) return this.close()
      this.fallback(false)
      return this.deliver(message.data)
    }
    const pc = this.pc
    if (!pc) return
    // A trickled ICE candidate may reach the socket before the SDP.
    this.negotiation = this.negotiation.then(async()=>{
      if (this.pc !== pc) return
      if (message.kind === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(message.candidate)
        else if (this.candidates.length < 64) this.candidates.push(message.candidate)
        else this.fallback()
        return
      }
      if (message.kind !== (this.options.host ? 'answer' : 'offer') || pc.remoteDescription) return
      await pc.setRemoteDescription({type:message.kind,sdp:message.sdp})
      for (const candidate of this.candidates.splice(0)) await pc.addIceCandidate(candidate)
      if (!this.options.host && this.pc === pc) await this.describe(pc,'answer')
    }).catch(()=>this.fallback())
  }

  private async describe(pc:RTCPeerConnection,kind:'offer'|'answer') {
    const description = kind==='offer' ? await pc.createOffer() : await pc.createAnswer()
    if (pc !== this.pc) return
    await pc.setLocalDescription(description)
    if (pc === this.pc && pc.localDescription) this.signal({kind,sdp:pc.localDescription.sdp})
  }

  private signal(message:PeerSignal) {
    if (this.closed) return
    try { this.options.signal(message) } catch { this.close() }
  }

  private bind(channel:RTCDataChannel) {
    this.channel = channel
    channel.onclose = channel.onerror = ()=>this.fallback()
    channel.onmessage = ({data})=>{
      if (this.channel===channel && this.route==='direct') this.readChunk(data)
    }
    const open = ()=>{
      if (this.channel!==channel || this.route || this.closed) return
      clearTimeout(this.deadline)
      this.route = 'direct'
      this.options.onOpen(this.route)
    }
    channel.onopen = open
    // Some browsers deliver an already-open in-band channel to the answerer.
    if (channel.readyState==='open') open()
  }

  send(text:string) {
    if (this.closed || !this.route) return
    const frame = ++this.sent + ':' + text
    const bytes = byteLength(frame)
    if (bytes > limit(this.options.host)) return this.close()
    if (this.route==='relay') return this.signal({kind:'relay',data:frame})
    this.pending.set(this.sent,{frame,bytes})
    this.pendingBytes += bytes
    if (this.pendingBytes > 768*1024 || this.pending.size > 96) return this.fallback()
    if (this.pending.size===1) this.watch()
    // Stay below conservative SCTP limits even for a large initial snapshot.
    // A non-ASCII slice may need 3 UTF-8 bytes/code unit; never cut a surrogate pair.
    const step = frame.length===bytes ? chunk : chunk / 3
    try {
      for (let at=0; at<frame.length;) {
        let end = Math.min(frame.length,at+step)
        if (end < frame.length && /[\uD800-\uDBFF]/.test(frame[end-1])) end--
        this.channel!.send((end===frame.length?'=':'+') + frame.slice(at,end))
        at = end
      }
    } catch {
      this.fallback()
    }
  }

  private watch() {
    clearTimeout(this.watchdog)
    if (this.pending.size) this.watchdog = setTimeout(()=>this.fallback(),2000)
  }

  private readChunk(data:unknown) {
    if (typeof data!=='string' || data.length<2 || data.length>chunk+1) return this.close()
    if (data[0]==='#') {
      const ack = Number(data.slice(1))
      if (!Number.isSafeInteger(ack) || ack<1 || ack>this.sent) return this.close()
      if (!this.pending.has(ack)) return
      for (const [seq,item] of this.pending) {
        if (seq>ack) break
        this.pendingBytes -= item.bytes
        this.pending.delete(seq)
      }
      this.watch()
      return
    }
    if (data[0]!=='+' && data[0]!=='=') return this.close()
    this.partialBytes += byteLength(data)-1
    if (this.partialBytes > limit(!this.options.host)) return this.close()
    this.partial += data.slice(1)
    if (data[0]==='+') return
    const frame = this.partial
    this.partial = ''
    this.partialBytes = 0
    this.deliver(frame)
    try { this.channel?.send('#'+this.received) } catch { this.fallback() }
  }

  private deliver(frame:string) {
    if (this.closed) return
    const colon = frame.indexOf(':')
    const id = Number(frame.slice(0,colon))
    if (colon<1 || !Number.isSafeInteger(id) || id<1 || id>this.received+1) return this.close()
    if (id<=this.received) return // crossed the cutover; the direct ACK got lost
    this.received = id
    this.options.onMessage(frame.slice(colon+1))
  }

  private fallback(notify=true) {
    if (this.closed || this.route==='relay') return
    const wasOpen = this.route==='direct'
    this.route = 'relay'
    this.stopRTC()
    if (notify) this.signal({kind:'fallback'})
    // Only replay unconfirmed complete messages, before accepting fresh sends.
    for (const {frame} of this.pending.values()) this.signal({kind:'relay',data:frame})
    this.pending.clear()
    this.pendingBytes = 0
    if (this.closed) return
    if (wasOpen) this.options.onPath?.(this.route)
    else this.options.onOpen(this.route)
  }

  private stopRTC() {
    clearTimeout(this.deadline)
    clearTimeout(this.watchdog)
    const {channel,pc} = this
    this.channel = this.pc = undefined
    this.partial = ''
    this.partialBytes = 0
    this.candidates = []
    if (channel) {
      channel.onmessage = channel.onopen = channel.onclose = channel.onerror = null
      channel.close()
    }
    pc?.close()
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.stopRTC()
    this.pending.clear()
    this.options.onClose()
  }
}
