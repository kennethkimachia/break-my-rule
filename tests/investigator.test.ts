import { afterEach, describe, expect, it, vi } from 'vitest'
import { reduce, start, type FlowEvent } from '../shared/flow'
import app, { type Env } from '../worker/index'

const page = { fetch: async () => new Response('page') } as unknown as Fetcher
const allow = { limit: async () => ({ success: true }) } as unknown as RateLimit
const env: Env = { ASSETS: page, PER_VISITOR: allow, EVERYONE: allow, OPENAI_API_KEY: 'test-key' }
const post = (body: unknown) => app.request('/api/investigate', { method: 'POST', body: JSON.stringify(body) }, env)
const mockFormulas = (...formulas: unknown[]) => {
  const text = JSON.stringify({ formulas })
  const body = { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] }
  const fetch = vi.fn(async () => new Response(JSON.stringify(body)))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

const swapped = '(count_b*average_a + count_a*average_b)/(count_a + count_b)'
const good = { topicId: 'averages', method: 'weighted them', first: 70, twin: 65 }

describe('investigate route', () => {
  it('skips proposals that fail and keeps the first that gives both answers', async () => {
    mockFormulas('fetch("x")', 'average_a + 10', 7, '65', swapped, '(average_a + average_b)/2')
    expect(await (await post(good)).json()).toEqual({ source: 'ai', formula: swapped })
  })
  it('returns nothing when no proposal passes', async () => {
    mockFormulas('(average_a + average_b)/2', 'average_b')
    expect(await (await post(good)).json()).toEqual({ source: 'fallback' })
  })
  it.each([
    ['an answer the wrong rule explains', { ...good, twin: 70 }],
    ['a correct twin', { ...good, twin: 75 }],
    ['a wrong first answer', { ...good, first: 71 }],
    ['a topic with no named inputs', { ...good, topicId: 'die', first: 2, twin: 3 }],
    ['answers that are not numbers', { ...good, twin: '65' }],
  ])('refuses %s without calling the model', async (_name, body) => {
    const fetch = mockFormulas(swapped)
    expect((await post(body)).status).toBe(400)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('ideas in the flow', () => {
  const at = (twin: number) =>
    (
      [
        { type: 'answer', value: 70 },
        { type: 'method', text: 'weighted them' },
        { type: 'answer', value: twin },
      ] as FlowEvent[]
    ).reduce(reduce, start('averages'))
  it('checks the formula again before keeping it', () => {
    expect(reduce(at(65), { type: 'idea', formula: swapped }).idea).toBe(swapped)
    expect(reduce(at(66), { type: 'idea', formula: swapped }).idea).toBeUndefined()
    expect(reduce(at(70), { type: 'idea', formula: '(average_a + average_b)/2' }).idea).toBeUndefined()
  })
  it('never moves the student or changes an outcome', () => {
    const before = at(65)
    const after = reduce(before, { type: 'idea', formula: swapped })
    expect({ ...after, idea: undefined }).toEqual({ ...before, idea: undefined })
  })
})
