import { randomBytes } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'
import { HOSTED_SEATS, type PeerClientPacket, type PeerServerPacket, type PeerSignal } from '@rift/game'

type Room = { code:string; host:WebSocket; guests:Map<string,WebSocket> }
const KiB = 1024
const randomId = () => randomBytes(12).toString('base64url')

function send(socket:WebSocket, packet:PeerServerPacket) {
  if (socket.readyState !== WebSocket.OPEN) return
  // Dropping a delta would break every subsequent snapshot on this link.
  const text = JSON.stringify(packet)
  if (socket.bufferedAmount + Buffer.byteLength(text) > 2048 * KiB) socket.terminate()
  else socket.send(text)
}

function reject(socket:WebSocket, message:string) {
  send(socket,{kind:'error',message})
  socket.close(1008)
}

// Rebuild every envelope, including the ICE object. Never reflect a supplied
// sender, room code, arbitrary nested object, or server-only event.
function parseSignal(packet:PeerClientPacket, host:boolean):PeerSignal | null {
  switch (packet.kind) {
    case 'offer':
    case 'answer':
      if (host !== (packet.kind === 'offer') || typeof packet.sdp !== 'string'
        || !packet.sdp || packet.sdp.length > 32 * KiB) return null
      return {kind:packet.kind, sdp:packet.sdp}
    case 'ice': {
      if (!packet.candidate) return null
      const {candidate,sdpMid,sdpMLineIndex,usernameFragment} = packet.candidate
      if (typeof candidate !== 'string' || candidate.length > 2048
        || (sdpMid != null && (typeof sdpMid !== 'string' || sdpMid.length > 128))
        || (sdpMLineIndex != null && (!Number.isInteger(sdpMLineIndex) || sdpMLineIndex < 0 || sdpMLineIndex > 65535))
        || (usernameFragment != null && (typeof usernameFragment !== 'string' || usernameFragment.length > 256))) return null
      return {kind:'ice',candidate:{candidate,sdpMid,sdpMLineIndex,usernameFragment}}
    }
    case 'relay':
      if (typeof packet.data !== 'string' || !packet.data || Buffer.byteLength(packet.data) > (host ? 512 : 8) * KiB) return null
      return {kind:'relay',data:packet.data}
    case 'fallback': return {kind:'fallback'}
    default: return null
  }
}

// The dedicated server only forwards point-to-point traffic. It never feeds
// these frames into Arena, stores SDP, or lists the invite codes.
export function createPeerRooms() {
  const rooms = new Map<string,Room>()
  const sockets = new WebSocketServer({noServer:true, maxPayload:1024 * KiB})
  const pendingPong = new WeakSet<WebSocket>()
  const heartbeat = setInterval(() => {
    for (const ws of sockets.clients) {
      if (pendingPong.has(ws)) ws.terminate()
      else if (ws.readyState === WebSocket.OPEN) {
        pendingPong.add(ws)
        ws.ping()
      }
    }
  }, 20_000)

  function accept(ws:WebSocket) {
    let room:Room | undefined, id = ''
    const deadline = setTimeout(() => ws.terminate(), 10_000)
    ws.on('pong', () => pendingPong.delete(ws))
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      clearTimeout(deadline)
      if (!room) return
      if (room.host === ws) {
        rooms.delete(room.code)
        for (const guest of room.guests.values()) reject(guest,'房主已离开')
      } else {
        room.guests.delete(id)
        send(room.host,{kind:'left',id})
      }
    })

    // One-second bursts, then refill continuously. A host carries at most
    // three guests' snapshots; a guest needs only inputs and signaling.
    let frames = 0, bytes = 0, last = performance.now()
    ws.on('message', (raw,binary) => {
      if (ws.readyState !== WebSocket.OPEN) return
      const host = room?.host === ws
      const size = (raw as Buffer).length // ws delivers text frames as Buffer
      const now = performance.now(), elapsed = (now - last) / 1000
      last = now
      frames = Math.max(0, frames - elapsed) + 1 / (host ? 240 : 120)
      bytes = Math.max(0, bytes - elapsed) + size / ((host ? 6144 : 256) * KiB)
      if (binary || (!room && size > 256) || (!host && size > 64 * KiB) || frames > 1 || bytes > 1)
        return reject(ws,'联机数据超限')

      let packet:PeerClientPacket
      try { packet = JSON.parse(raw.toString()) } catch { return reject(ws,'联机数据格式错误') }
      if (!packet || typeof packet !== 'object') return reject(ws,'联机数据格式错误')
      if (!room) {
        clearTimeout(deadline)
        if (packet.kind === 'host') {
          let code = randomId()
          while (rooms.has(code)) code = randomId()
          room = {code,host:ws,guests:new Map()}
          id = 'host'
          rooms.set(code,room)
        } else if (packet.kind === 'join' && typeof packet.code === 'string') {
          const target = rooms.get(packet.code)
          if (!target || target.host.readyState !== WebSocket.OPEN) return reject(ws,'房间不存在或已关闭')
          if (target.guests.size >= HOSTED_SEATS - 1) return reject(ws,'房间已满')
          room = target
          do { id = randomId() } while (room.guests.has(id))
          room.guests.set(id,ws)
          send(room.host,{kind:'joined',id})
        } else return reject(ws,'请先创建或加入房间')
        return send(ws,{kind:'ready',id,code:room.code})
      }

      if (!('to' in packet) || typeof packet.to !== 'string'
        || (host ? !/^[\w-]{16}$/.test(packet.to) : packet.to !== 'host')) return reject(ws,'收件人无效')
      const recipient = host ? room.guests.get(packet.to) : room.host
      if (!recipient) return // an in-flight host frame can race guest departure
      if (host && packet.kind === 'kick') return reject(recipient,'已被房主移出房间')
      const signal = parseSignal(packet,host)
      if (!signal) return reject(ws,'不支持的联机消息')
      send(recipient,{...signal,from:id})
    })
  }

  return {
    sockets, accept,
    close() {
      clearInterval(heartbeat)
      for (const socket of sockets.clients) socket.terminate()
      sockets.close()
    }
  }
}
