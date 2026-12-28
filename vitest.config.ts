import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { prerenderedMaths } from './scripts/maths-plugin.ts'

export default defineConfig({
  plugins: [prerenderedMaths()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Some tests go through every screen of a topic, which takes a few seconds on a busy computer.
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 30_000 },
})
