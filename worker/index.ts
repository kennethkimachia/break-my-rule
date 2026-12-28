import { Hono, type MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { coach } from './coach'
import { investigate } from './investigator'
import { readCoach, readInvestigate, readMatch } from './input'
import { match } from './matcher'

export interface Env {
  /** Set with `wrangler secret put OPENAI_API_KEY`. The app works without it. */
  OPENAI_API_KEY?: string
  PER_VISITOR: RateLimit
  EVERYONE: RateLimit
}

type App = { Bindings: Env }

const app = new Hono<App>()

/** Slows down abuse. The per-visitor limit is high because a whole class can share one address. */
const limited: MiddlewareHandler<App> = async (c, next) => {
  const site = c.req.header('Sec-Fetch-Site')
  if (site && site !== 'same-origin') return c.json({ error: 'forbidden' }, 403)
  const visitor = await c.env.PER_VISITOR.limit({ key: c.req.header('CF-Connecting-IP') ?? 'unknown' })
  if (!visitor.success) return c.json({ error: 'too_many_requests' }, 429)
  const everyone = await c.env.EVERYONE.limit({ key: 'all' })
  if (!everyone.success) return c.json({ error: 'too_many_requests' }, 429)
  return next()
}

const small = bodyLimit({ maxSize: 8 * 1024, onError: (c) => c.json({ error: 'too_large' }, 413) })

app.get('/api/health', (c) => c.json({ ok: true, ai: Boolean(c.env.OPENAI_API_KEY) }))

app.post('/api/coach', small, limited, async (c) => {
  const request = readCoach(await c.req.json().catch(() => null))
  if (!request) return c.json({ error: 'bad_request' }, 400)
  return c.json(await coach(request, c.env.OPENAI_API_KEY))
})

app.post('/api/match', small, limited, async (c) => {
  const request = readMatch(await c.req.json().catch(() => null))
  if (!request) return c.json({ error: 'bad_request' }, 400)
  return c.json(await match(request, c.env.OPENAI_API_KEY))
})

app.post('/api/investigate', small, limited, async (c) => {
  const request = readInvestigate(await c.req.json().catch(() => null))
  const result = request && (await investigate(request, c.env.OPENAI_API_KEY))
  return result ? c.json(result) : c.json({ error: 'bad_request' }, 400)
})

app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((error, c) => {
  console.error(`server error: ${error.name}`)
  return c.json({ error: 'server_error' }, 500)
})

export default app
