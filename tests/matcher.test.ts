import { afterEach, describe, expect, it, vi } from 'vitest'
import { start, type FlowState } from '../shared/flow'
import { confirmLead, heldNote } from '../src/followups'
import app, { type Env } from '../worker/index'

const page = { fetch: async () => new Response('page') } as unknown as Fetcher
const allow = { limit: async () => ({ success: true }) } as unknown as RateLimit
const env: Env = { ASSETS: page, PER_VISITOR: allow, EVERYONE: allow, OPENAI_API_KEY: 'test-key' }
const post = (body: unknown) => app.request('/api/match', { method: 'POST', body: JSON.stringify(body) }, env)
const mockModel = (text: string) => {
  const body = { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] }
  const fetch = vi.fn(async () => new Response(JSON.stringify(body)))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

describe('match route', () => {
  it('returns one of the four labels', async () => {
    mockModel('{"label":"wrong_rule"}')
    const response = await post({ topicId: 'averages', method: 'added 60 and 80 and halved' })
    expect(await response.json()).toEqual({ source: 'ai', label: 'wrong_rule' })
  })
  it('falls back on any other label', async () => {
    mockModel('{"label":"passed"}')
    expect(await (await post({ topicId: 'averages', method: 'added 60 and 80' })).json()).toEqual({
      source: 'fallback',
    })
  })
  it('does not call the model for vague text', async () => {
    const fetch = mockModel('{"label":"other"}')
    expect(await (await post({ topicId: 'averages', method: 'idk' })).json()).toEqual({ source: 'fallback' })
    expect(fetch).not.toHaveBeenCalled()
  })
  it('rejects bad input', async () => {
    expect((await post({ topicId: 'nope', method: 'x' })).status).toBe(400)
    expect((await post({ topicId: 'averages', method: 5 })).status).toBe(400)
  })
})

describe('follow-up wording', () => {
  const state = (match?: FlowState['match']): FlowState => ({ ...start('averages'), method: 'halved it', match })
  it('has wording for every label, and for no label', () => {
    expect(confirmLead(state('wrong_rule'))).toContain('would fit')
    expect(confirmLead(state('correct_rule'))).toContain('sounds a bit different')
    expect(confirmLead(state('other'))).toContain('sounds a bit different')
    expect(confirmLead(state('unclear'))).toBe('')
    expect(confirmLead(state())).toBe('')
    expect(confirmLead({ ...state('wrong_rule'), method: '' })).toBe('')
  })
  it('never judges the student', () => {
    for (const label of ['correct_rule', 'wrong_rule', 'other', 'unclear', undefined] as const) {
      expect(confirmLead(state(label)) + heldNote(state(label))).not.toMatch(/understand|misconception/i)
    }
  })
})
