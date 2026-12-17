import { createServer } from 'http'
import { resolve, dirname } from 'path'
import { existsSync } from 'fs'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import { WebSocketServer } from 'ws'
import { createLiveSync } from './lib/live-sync.js'
import { createDocumentRoutes } from './routes/documents.js'
import { createChatRoutes } from './routes/chat.js'
import { createMiscRoutes } from './routes/misc.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(__dirname, '../.env') })

const app = express()
const PORT = parseInt(process.env.API_PORT || '3003', 10)

app.use(cors())
app.use(express.json({ limit: '100mb' }))
app.use(express.static(resolve(__dirname, '../dist')))

const server = createServer(app)
const wss = new WebSocketServer({ server, path: '/ws' })

function broadcast(message) {
  const data = JSON.stringify(message)
  for (const wsClient of wss.clients) {
    if (wsClient.readyState === 1 /* OPEN */) wsClient.send(data)
  }
}

const liveSync = createLiveSync({ broadcast })

app.use('/api', createDocumentRoutes(liveSync))
app.use('/api', createChatRoutes())
app.use('/api', createMiscRoutes({ __dirname, port: PORT }))

// SPA fallback for production
app.get('*', (_req, res) => {
  const indexPath = resolve(__dirname, '../dist/index.html')
  if (existsSync(indexPath)) {
    res.sendFile(indexPath)
  } else {
    res.status(404).send('Not found — run `npm run build` first')
  }
})

server.listen(PORT, () => {
  console.log(`My Editor running at http://localhost:${PORT}`)
  if (process.env.DATA_FILE) {
    console.log(`Default file: ${process.env.DATA_FILE}`)
  }
})
