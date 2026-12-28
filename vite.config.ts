import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { prerenderedMaths } from './scripts/maths-plugin.ts'

const worker = 'http://localhost:8787'

export default defineConfig({
  plugins: [prerenderedMaths(), react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The Worker only answers its own pages, so speak as one. Browsers still mark requests
  // from other sites with Sec-Fetch-Site, and the Worker turns those away.
  server: { proxy: { '/api': { target: worker, changeOrigin: true, headers: { origin: worker } } } },
})
