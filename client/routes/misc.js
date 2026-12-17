import { Router } from 'express'
import { resolve } from 'path'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { spawn } from 'child_process'

/**
 * @param {{ __dirname: string, port: number }} opts
 */
export function createMiscRoutes({ __dirname, port }) {
  const router = Router()

  router.get('/health', (_req, res) => res.json({ ok: true, port }))

  // Reveal a file or folder in the OS file manager (macOS: open -R)
  router.post('/reveal', (req, res) => {
    const { path: targetPath } = req.body
    if (!targetPath || typeof targetPath !== 'string') {
      return res.status(400).json({ error: 'path is required' })
    }
    const child = spawn('open', ['-R', targetPath], { detached: true, stdio: 'ignore' })
    child.unref()
    res.json({ ok: true })
  })

  // Save feedback JSON; spawn triage for urgent items
  router.post('/feedback', (req, res) => {
    const { urgency, comment, app: appName, url, selectedText, pickedElement, appContext } = req.body

    const now = new Date()
    const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const feedDir = resolve(__dirname, '../feedback')
    const feedFile = resolve(feedDir, `${stamp}.json`)

    const isUrgent = urgency !== null && urgency !== undefined && urgency <= 4
    const record = {
      timestamp: now.toISOString(),
      app: appName ?? 'My Editor',
      urgency: urgency ?? null,
      comment: comment ?? '',
      url: url ?? '',
      selectedText: selectedText ?? '',
      pickedElement: pickedElement ?? null,
      appContext: appContext ?? {},
      status: isUrgent ? 'pending' : 'analytics',
    }

    try {
      mkdirSync(feedDir, { recursive: true })
      writeFileSync(feedFile, JSON.stringify(record, null, 2))
    } catch (err) {
      console.error('Failed to write feedback:', err)
      return res.status(500).json({ ok: false })
    }

    res.json({ ok: true })

    if (isUrgent) {
      const triageScript = resolve(__dirname, '../../simple-shared/scripts/triage.js')
      const child = spawn('node', [triageScript, feedFile], { detached: true, stdio: 'ignore' })
      child.unref()
    }
  })

  return router
}
