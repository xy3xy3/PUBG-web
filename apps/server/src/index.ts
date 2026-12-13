import { createArena } from './http.js'

const app = createArena()
const port = Number(process.env.PORT ?? 3000)
app.server.listen(port, process.env.HOST ?? '0.0.0.0', () => {
  console.log('Riftfall multiplayer listening on port ' + port)
})
process.once('SIGTERM', app.close)
process.once('SIGINT', app.close)
