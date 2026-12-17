import { readFile } from 'fs/promises'
import chokidar from 'chokidar'

const OWN_WRITE_WINDOW_MS = 2000 // match autosave debounce

/**
 * File watcher + own-write suppression for live sync over WebSocket.
 * @param {{ broadcast: (message: object) => void }} opts
 */
export function createLiveSync({ broadcast }) {
  let watcher = null
  let watchedFile = null
  const ownWrites = new Set()

  function markOwnWrite(filePath) {
    if (filePath !== watchedFile) return
    const ts = Date.now()
    ownWrites.add(ts)
    setTimeout(() => ownWrites.delete(ts), OWN_WRITE_WINDOW_MS)
  }

  function isOwnWrite() {
    return ownWrites.size > 0
  }

  function updateWatcher(filePath) {
    if (watchedFile === filePath) return

    if (watcher) {
      watcher.close()
      watcher = null
    }

    watchedFile = filePath

    watcher = chokidar.watch(filePath, {
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 100 },
    })

    watcher.on('change', async (path) => {
      if (isOwnWrite()) return
      try {
        const content = await readFile(path, 'utf8')
        broadcast({ type: 'file:changed', content })
      } catch { /* file may have been deleted — ignore */ }
    })

    watcher.on('unlink', () => {
      broadcast({ type: 'file:deleted' })
    })
  }

  return { markOwnWrite, updateWatcher }
}
