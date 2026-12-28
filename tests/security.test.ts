import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COST, DAILY_PER_VISITOR, DAILY_TOTAL } from '../worker/budget'
import { visitorOf } from '../worker/guard'
import { OWN, budget, budgetObject, deny, env, get, post } from './server'

const model = vi.fn(
  async () =>
    new Response(
      JSON.stringify({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: '{"label":"wrong_rule"}' }] }],
      }),
    ),
)
beforeEach(() => vi.stubGlobal('fetch', model.mockClear()))
afterEach(() => vi.unstubAllGlobals())

const good = { topicId: 'averages', method: 'added 60 and 80 and halved' }
const match = (bindings = env(), headers: Record<string, string> = OWN, body: unknown = good) =>
  post('/api/match', body, bindings, headers)
const json = { 'Content-Type': 'application/json' }

describe('who may use the AI routes', () => {
  it.each([
    ['no Origin at all', json],
    ['another site', { ...json, Origin: 'https://evil.example' }],
    ['a sandboxed page', { ...json, Origin: 'null' }],
    ['a look-alike address', { ...json, Origin: 'http://localhost.evil.example' }],
    ['another port', { ...json, Origin: 'http://localhost:9999' }],
    ['a cross-site fetch', { ...OWN, 'Sec-Fetch-Site': 'cross-site' }],
    ['a neighbouring workers.dev site', { ...OWN, 'Sec-Fetch-Site': 'same-site' }],
  ])('turns away %s', async (_name, headers) => {
    for (const path of ['/api/coach', '/api/match', '/api/investigate']) {
      expect((await post(path, good, env(), headers as Record<string, string>)).status, path).toBe(403)
    }
    expect(model).not.toHaveBeenCalled()
  })

  it('only reads JSON', async () => {
    expect((await match(env(), { Origin: OWN.Origin, 'Content-Type': 'text/plain' })).status).toBe(415)
    expect((await match(env(), { ...OWN, 'Content-Type': 'application/json; charset=utf-8' })).status).toBe(200)
    expect((await match(env(), { ...OWN, 'Sec-Fetch-Site': 'same-origin' })).status).toBe(200)
  })
})

describe('counting visitors', () => {
  it('counts a whole IPv6 block as one visitor', () => {
    const block = '2001:db8:1:2::/64'
    for (const address of ['2001:db8:1:2::1', '2001:0db8:0001:0002:ffff:1:2:3', '2001:DB8:1:2:a:b:c:d']) {
      expect(visitorOf(address)).toBe(block)
    }
    expect(visitorOf('2001:db8:1:3::1')).not.toBe(block)
    expect(visitorOf('2001:db8::1')).toBe('2001:db8:0:0::/64')
    expect(visitorOf('::1')).toBe('0:0:0:0::/64')
  })
  it('keeps IPv4 addresses apart', () => {
    expect(visitorOf('192.0.2.1')).toBe('192.0.2.1')
    expect(visitorOf('::ffff:192.0.2.1')).toBe('192.0.2.1')
    expect(visitorOf(undefined)).toBe('unknown')
  })
})

describe('the daily AI budget', () => {
  const noon = Date.UTC(2026, 11, 28, 12)
  const DAY = 24 * 60 * 60 * 1000

  it('stops one visitor without stopping others', async () => {
    const { object } = budgetObject()
    let calls = 0
    while (await object.spend('a', COST.investigate, noon)) calls++
    expect(calls).toBe(Math.floor(DAILY_PER_VISITOR / COST.investigate))
    expect(await object.spend('b', COST.investigate, noon)).toBe(true)
  })

  it('stops everyone at the total, however many addresses are used', async () => {
    const { object } = budgetObject()
    let spent = 0
    for (let i = 0; i < 2000; i++) if (await object.spend(`visitor ${i}`, COST.coach, noon)) spent += COST.coach
    expect(spent).toBeLessThanOrEqual(DAILY_TOTAL)
    expect(spent).toBeGreaterThan(DAILY_TOTAL - COST.coach)
  })

  it('cannot be overspent by asking many times at once', async () => {
    const { object } = budgetObject()
    const ask = () =>
      object.fetch(new Request('https://budget/', { method: 'POST', body: '{"visitor":"a","cost":100}' }))
    const answers = await Promise.all(Array.from({ length: 50 }, async () => (await ask()).json()))
    expect(answers.filter((a) => (a as { allowed: boolean }).allowed)).toHaveLength(DAILY_PER_VISITOR / 100)
  })

  it('starts again the next day, and wipes what it knew about visitors', async () => {
    const { object, saved, alarms } = budgetObject()
    while (await object.spend('a', 100, noon));
    expect(await object.spend('a', 100, noon + DAY)).toBe(true)
    expect(saved.size).toBe(2)
    expect(alarms[0]).toBe(Date.UTC(2026, 11, 29))
    await object.alarm()
    expect(saved.size).toBe(0)
  })

  it('never stores the address', async () => {
    const { object, saved } = budgetObject()
    await object.spend('192.0.2.1', 1, noon)
    expect(JSON.stringify([...saved])).not.toContain('192.0.2.1')
  })

  it('covers the most each job can cost', () => {
    // $0.10 and $0.50 per million tokens in and out, with room for text made of the costliest characters.
    const worst = (input: number, output: number) => (input * 0.1 + output * 0.5) / 100
    expect(COST.coach).toBeGreaterThanOrEqual(worst(7000, 300))
    expect(COST.match).toBeGreaterThanOrEqual(worst(2500, 50))
    expect(COST.investigate).toBeGreaterThanOrEqual(worst(2500, 3000))
  })
})

describe('when the limits run out', () => {
  const spent = { fetch: async () => Response.json({ allowed: false }) }
  const broken = {
    fetch: async () => {
      throw new Error('storage is down')
    },
  }
  it.each([
    ['the budget is spent', { AI_BUDGET: budget(spent) }],
    ['the budget cannot be read', { AI_BUDGET: budget(broken) }],
    ['everyone together is too fast', { EVERYONE: deny }],
  ])('uses the written text and makes no call if %s', async (_name, bindings) => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await (await match(env(bindings))).json()).toEqual({ source: 'fallback' })
    expect(model).not.toHaveBeenCalled()
    quiet.mockRestore()
  })

  it('spends nothing on requests that never reach the model', async () => {
    const { object, saved } = budgetObject()
    const bindings = env({ AI_BUDGET: budget(object) })
    expect((await match(bindings, OWN, { topicId: 'nope', method: 'x' })).status).toBe(400)
    expect((await match(bindings, OWN, { ...good, method: 'idk' })).status).toBe(200)
    expect((await match(bindings, json)).status).toBe(403)
    expect(saved.size).toBe(0)
    await match(bindings)
    expect(saved.get('day')).toMatchObject({ spent: COST.match })
  })
})

describe('headers on what the Worker writes', () => {
  it('are set on every answer, errors included', async () => {
    const answers = [
      await get('/api/health'),
      await get('/api/nope'),
      await get('/missing.js'),
      await match(),
      await match(env(), json),
      await match(env(), OWN, 'not json'),
    ]
    for (const { headers } of answers) {
      expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
      expect(headers.get('Cache-Control')).toBe('no-store')
      expect(headers.get('Content-Security-Policy')).toContain("default-src 'none'")
    }
  })
})
