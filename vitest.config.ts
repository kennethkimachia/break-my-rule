import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { prerenderedMaths } from './scripts/maths-plugin.ts'

export default defineConfig({
  plugins: [prerenderedMaths()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'] },
})
