import { AiBudget } from '../worker/budget'
import app, { type Env } from '../worker/index'

/** Just enough of Cloudflare to run the Worker in a test. */

const limit = (success: boolean) => ({ limit: async () => ({ success }) }) as unknown as RateLimit
export const allow = limit(true)
export const deny = limit(false)

/** A budget object with its storage in memory. */
export function budgetObject() {
  const saved = new Map<string, unknown>()
  const alarms: number[] = []
  const storage = {
    get: async (key: string) => saved.get(key),
    put: async (entries: object) => Object.entries(entries).forEach(([key, value]) => saved.set(key, value)),
    deleteAll: async () => saved.clear(),
    setAlarm: async (time: number) => void alarms.push(time),
  }
  let last: Promise<unknown> = Promise.resolve()
  const blockConcurrencyWhile = <T>(work: () => Promise<T>) => {
    const result = last.then(work)
    last = result
    return result
  }
  const object = new AiBudget({ storage, blockConcurrencyWhile } as unknown as DurableObjectState)
  return { object, saved, alarms }
}

export const budget = (object: Pick<AiBudget, 'fetch'> = budgetObject().object) =>
  ({
    idFromName: (name: string) => name,
    get: () => ({ fetch: (url: string, init: RequestInit) => object.fetch(new Request(url, init)) }),
  }) as unknown as DurableObjectNamespace

export const env = (extra: Partial<Env> = {}): Env => ({
  ASSETS: { fetch: async () => new Response('page') } as unknown as Fetcher,
  PER_VISITOR: allow,
  EVERYONE: allow,
  AI_BUDGET: budget(),
  OPENAI_API_KEY: 'test-key',
  ...extra,
})

export const OWN = { Origin: 'http://localhost', 'Content-Type': 'application/json' }

/** Posts the way the app's own pages do. Headers replace those, so tests can pretend to be something else. */
export const post = (path: string, body: unknown, bindings = env(), headers: Record<string, string> = OWN) =>
  app.request(path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }, bindings)

export const get = (path: string) => app.request(path, {}, env())
