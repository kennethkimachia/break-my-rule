import { afterEach, describe, expect, it, vi } from 'vitest'
import app, { type Env } from '../worker/index'
import { acceptMove } from '../worker/coach'

const page = { fetch: async () => new Response('page') } as unknown as Fetcher
const allow = { limit: async () => ({ success: true }) } as unknown as RateLimit
const deny = { limit: async () => ({ success: false }) } as unknown as RateLimit
const env = (extra: Partial<Env> = {}): Env => ({
  ASSETS: page,
  PER_VISITOR: allow,
  EVERYONE: allow,
  OPENAI_API_KEY: 'test-key',
  ...extra,
})
const post = (body: unknown, bindings = env(), headers: Record<string, string> = {}) =>
  app.request(
    '/api/coach',
    { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers },
    bindings,
  )
const good = {
  topicId: 'averages',
  brokeOn: 'twin',
  method: 'added and halved',
  turns: [{ question: 'made up by the browser', reply: 'the classes?' }],
}
const reply = (...texts: string[]) => ({
  status: 'completed',
  output: texts.map((text) => ({ type: 'message', content: [{ type: 'output_text', text }] })),
})
const mockModel = (body: unknown, status = 200) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const askMove = JSON.stringify({ move: 'ask', message: 'How many students are in each class?' })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('coach route', () => {
  it('returns a checked question from the model', async () => {
    const fetch = mockModel(reply(askMove))
    expect(await (await post(good)).json()).toEqual({
      source: 'ai',
      move: 'ask',
      message: 'How many students are in each class?',
    })
    const sent = JSON.parse(fetch.mock.calls[0]![1].body as string)
    expect(sent).toMatchObject({ model: 'gpt-6-luna', store: false, text: { format: { strict: true } } })
    // Student text is only ever in the data message, and our own question replaces the browser's.
    expect(sent.input[0].content).not.toContain('added and halved')
    expect(sent.input[1].content).toContain('added and halved')
    expect(sent.input[1].content).not.toContain('made up by the browser')
    expect(sent.input[1].content).toContain('"correct_answer":75')
  })

  it('uses the first valid message when the model returns two', async () => {
    mockModel(reply('not json', askMove))
    expect(await (await post(good)).json()).toMatchObject({ source: 'ai' })
  })

  it('falls back without a key, and does not call the model', async () => {
    const fetch = mockModel(reply(askMove))
    expect(await (await post(good, env({ OPENAI_API_KEY: undefined }))).json()).toEqual({ source: 'fallback' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['an API error', { error: 'x' }, 500],
    ['a cut-off reply', { ...reply(askMove), status: 'incomplete' }, 200],
    ['a refusal', { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] }, 200],
    ['the wrong shape', reply('{"move":"pass","message":"Hi"}'), 200],
  ])('falls back on %s', async (_name, body, status) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockModel(body, status)
    expect(await (await post(good)).json()).toEqual({ source: 'fallback' })
  })

  it('falls back on a timeout, and never logs student text', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => {
      throw new DOMException('added and halved', 'TimeoutError')
    })
    expect(await (await post(good)).json()).toEqual({ source: 'fallback' })
    expect(JSON.stringify(log.mock.calls)).not.toContain('added and halved')
  })

  it('stops after three questions', async () => {
    const fetch = mockModel(reply(askMove))
    const turns = Array(3).fill(good.turns[0])
    expect(await (await post({ ...good, turns })).json()).toEqual({ source: 'fallback' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['broken JSON', '{'],
    ['an unknown topic', { ...good, topicId: 'constructor' }],
    ['a question that cannot break', { ...good, brokeOn: 'first' }],
    ['long text', { ...good, method: 'a'.repeat(301) }],
    ['no turns', { ...good, turns: [] }],
    ['too many turns', { ...good, turns: Array(4).fill(good.turns[0]) }],
    ['text that is not text', { ...good, method: { a: 1 } }],
  ])('rejects %s', async (_name, body) => {
    expect((await post(body)).status).toBe(400)
  })

  it('limits size, rate and other sites', async () => {
    expect((await post({ ...good, extra: 'a'.repeat(9000) })).status).toBe(413)
    expect((await post(good, env({ PER_VISITOR: deny }))).status).toBe(429)
    expect((await post(good, env({ EVERYONE: deny }))).status).toBe(429)
    expect((await post(good, env(), { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403)
  })
})

describe('pages and files', () => {
  const get = (path: string) => app.request(path, {}, env())
  it.each(['/about', '/topic/spam', '/anything'])('serves the app at %s', async (path) => {
    expect(await (await get(path)).text()).toBe('page')
  })
  it.each(['/assets/index-old.css', '/assets/index-old.js', '/api/nope'])('gives a real 404 for %s', async (path) => {
    const response = await get(path)
    expect(response.status).toBe(404)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })
})

describe('coach reply check', () => {
  it.each([
    { move: 'ask', message: 'No question here.' },
    { move: 'ask', message: 'Two? Questions?' },
    { move: 'ask', message: 'What is your name?' },
    { move: 'show_rule', message: 'You understand this now.' },
    { move: 'show_rule', message: 'You had a misconception.' },
    { move: 'show_rule', message: 'Shall we look?' },
    { move: 'show_rule', message: 'See https://example.com' },
    { move: 'show_rule', message: 'a'.repeat(301) },
    { move: 'show_rule' },
    null,
  ])('rejects %j', (value) => expect(acceptMove(value)).toBeNull())
})
