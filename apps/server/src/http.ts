import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { WebSocketServer } from 'ws'
import sirv from 'sirv'
import { Arena } from './arena.js'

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
  const sockets = new WebSocketServer({ server, path:'/ws', maxPayload:4096 })
  sockets.on('connection', socket => arena.accept(socket))
  const timer = setInterval(() => arena.pump(), 10)
  return {
    server,
    close() {
      clearInterval(timer)
      for (const socket of sockets.clients) socket.terminate()
      sockets.close()
      server.close()
    }
  }
}
