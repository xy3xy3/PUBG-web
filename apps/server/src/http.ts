import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { WebSocketServer } from 'ws'
import sirv from 'sirv'
import { Arena } from './arena.js'
import { createPeerRooms } from './peerRooms.js'

export function createArena(countdownSeconds = 5, staticRoot = resolve('apps/client/dist')) {
  const arena = new Arena(countdownSeconds)
  // sirv's static directory index goes stale when a live build changes Vite hashes.
  const serve = sirv(staticRoot, {
    etag:true, dev:true,
    setHeaders(res,path) {
      if(path.startsWith('/assets/'))res.setHeader('Cache-Control','public, max-age=31536000, immutable')
    }
  })
  const server = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type':'application/json' })
      res.end('{"ok":true}')
      return
    }
    serve(req, res)
  })
  const sockets = new WebSocketServer({ noServer:true, path:'/ws', maxPayload:4096 })
  const peers = createPeerRooms()
  server.on('upgrade', (req,socket,head) => {
    if (req.url !== '/peer') {
      // Preserve /ws and its existing payload limit and path checks.
      return sockets.handleUpgrade(req,socket,head,ws => arena.accept(ws))
    }
    const {host,origin} = req.headers
    if (!host || (origin !== 'https://' + host && origin !== 'http://' + host)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    if (peers.sockets.clients.size >= 256) {
      socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n')
      return
    }
    peers.sockets.handleUpgrade(req,socket,head,peers.accept)
  })
  const timer = setInterval(() => arena.pump(), 10)
  return {
    server,
    close() {
      clearInterval(timer)
      peers.close()
      for (const socket of sockets.clients) socket.terminate()
      sockets.close()
      server.close()
    }
  }
}
