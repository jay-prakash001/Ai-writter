import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const { API_PORT: configuredApiPort } = loadEnv(mode, path.resolve(__dirname, '..'), 'API_')
  const apiPort = process.env.API_PORT || configuredApiPort || '3003'
  const apiTarget = `http://localhost:${apiPort}`

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, 'src/shared'),
      },
    },
    server: {
      port: 3000,
      strictPort: true, // fail fast instead of silently stealing another app's port
      open: true, // open the editor in the browser when the app starts
      // Proxy /api and /ws requests to the Express server during development
      proxy: {
        '/api': apiTarget,
        '/ws': {
          target: apiTarget.replace(/^http/, 'ws'),
          ws: true,
        },
      },
    },
    build: {
      outDir: '../dist',
      emptyOutDir: true,
    },
  }
})
