import type { Context, MiddlewareHandler } from 'hono'
import { COST } from './budget'
import type { Ai } from './openai'

export interface Env {
  /** Set with `wrangler secret put OPENAI_API_KEY`. The app works without it. */
  OPENAI_API_KEY?: string
  PER_VISITOR: RateLimit
  EVERYONE: RateLimit
  AI_BUDGET: DurableObjectNamespace
  ASSETS: Fetcher
}

export type App = { Bindings: Env }

/**
 * Who a request counts against. One home or phone gets a whole block of IPv6
 * addresses, so those count together. Otherwise anyone could dodge the limits
 * by switching address.
 */
export function visitorOf(address: string | undefined): string {
  if (!address) return 'unknown'
  if (!address.includes(':')) return address
  // An IPv4 address written as IPv6, such as ::ffff:192.0.2.1.
  if (address.includes('.')) return address.slice(address.lastIndexOf(':') + 1)
  const [head = '', tail] = address.toLowerCase().split('::')
  const before = head ? head.split(':') : []
  const after = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - before.length - after.length)
  const groups = [...before, ...Array<string>(zeros).fill('0'), ...after]
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`
}

const visitor = (c: Context<App>) => visitorOf(c.req.header('CF-Connecting-IP'))

/**
 * Turns away other websites, then anyone asking too often. Browsers always
 * send Origin with a POST and don't let a page fake it. A script can fake it,
 * so the limits and the daily budget are what protect the bill.
 */
export const guarded: MiddlewareHandler<App> = async (c, next) => {
  const site = c.req.header('Sec-Fetch-Site')
  const ownPage = c.req.header('Origin') === new URL(c.req.url).origin && (!site || site === 'same-origin')
  if (!ownPage) return c.json({ error: 'forbidden' }, 403)
  if (!/^application\/json\s*(;|$)/i.test(c.req.header('Content-Type') ?? '')) {
    return c.json({ error: 'not_json' }, 415)
  }
  const { success } = await c.env.PER_VISITOR.limit({ key: visitor(c) })
  if (!success) return c.json({ error: 'too_many_requests' }, 429)
  return next()
}

/**
 * What a job needs to use AI. The shared limits are only checked when a call
 * is really about to be made, so junk requests can't use them up for everyone.
 */
export function aiFor(c: Context<App>, job: keyof typeof COST): Ai {
  return {
    key: c.env.OPENAI_API_KEY,
    async allowed() {
      const { success } = await c.env.EVERYONE.limit({ key: 'all' })
      if (!success) return false
      const budget = c.env.AI_BUDGET.get(c.env.AI_BUDGET.idFromName('all'))
      const response = await budget.fetch('https://budget/', {
        method: 'POST',
        body: JSON.stringify({ visitor: visitor(c), cost: COST[job] }),
      })
      return response.ok && ((await response.json()) as { allowed?: unknown }).allowed === true
    },
  }
}

/** For answers the Worker writes itself. The app's own pages get theirs from `public/_headers`. */
export const safeHeaders: MiddlewareHandler<App> = async (c, next) => {
  await next()
  if (c.res.headers.has('Content-Security-Policy')) return
  c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'no-referrer')
  c.header('Cache-Control', 'no-store')
}
