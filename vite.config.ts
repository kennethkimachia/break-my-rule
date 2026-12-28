import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import katex from 'katex'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { QUESTION_IDS, TOPICS, TOPIC_IDS } from './shared/topics.ts'

/**
 * Renders every formula with KaTeX while building, so students download the
 * finished markup instead of the 270 KB KaTeX library.
 */
function prerenderedMaths(): Plugin {
  const id = 'virtual:maths'
  return {
    name: 'prerendered-maths',
    resolveId: (source) => (source === id ? `\0${id}` : null),
    load(source) {
      if (source !== `\0${id}`) return null
      const html: Record<string, string> = {}
      for (const topic of TOPIC_IDS) {
        for (const question of QUESTION_IDS) {
          const { tex, stepsTex } = TOPICS[topic].questions[question]
          for (const formula of [tex, stepsTex]) {
            if (formula) html[formula] = katex.renderToString(formula, { throwOnError: true, displayMode: true })
          }
        }
      }
      return `export default ${JSON.stringify(html)}`
    },
  }
}

export default defineConfig({
  plugins: [prerenderedMaths(), react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
