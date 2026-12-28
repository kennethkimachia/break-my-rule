import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { missedFirst } from '../../shared/flow'
import { story } from '../../shared/story'
import { TOPICS } from '../../shared/topics'
import { everyStep } from '../walk'
import { render, saveAndLoad } from './every-screen'

beforeAll(() => vi.stubGlobal('location', { pathname: '/' }))
afterEach(() => vi.unstubAllGlobals())

describe('the example from the brief', () => {
  it('reads as written', () => {
    const state = everyStep('averages')
      .map((s) => s.to)
      .find(
        (s) =>
          s.stage === 'summary' &&
          missedFirst(s) &&
          s.answers.twin?.outcome === 'correct' &&
          s.answers.final?.outcome === 'correct',
      )!
    expect(story(state)).toBe('You missed the first one, then your method held up on two new questions.')
  })
})

describe('the spam explanation', () => {
  it('asks what happens with less spam, without giving the twin’s answer', () => {
    const { first, twin } = TOPICS.spam.questions
    expect(first.note).toBe(
      'The answer matches the filter’s 90% only because half the emails are spam. What if fewer were?',
    )
    expect(twin.note).toBeUndefined()
    const html = render(everyStep('spam').find((s) => s.to.stage === 'first_wrong')!.to)
    expect(html).toContain(first.note)
    expect(html).not.toContain('50%')
  })
})

describe('progress saved by the old version', () => {
  const old = (extra: object) => ({
    topicId: 'averages',
    stage: 'first',
    answers: {},
    method: '',
    calculation: '',
    coach: [],
    ruleShown: false,
    ...extra,
  })

  it('turns the old dead end into a way forward', () => {
    const saved = old({ stage: 'first_wrong', answers: { first: { value: 12, outcome: 'other' } } })
    const session = saveAndLoad({ sessions: { averages: saved }, finished: {} }).sessions.averages!
    expect(render(session)).toContain('Now try it with new numbers')
  })

  it.each([
    ['nothing', null],
    ['a list', []],
    ['text', 'hello'],
    ['an unknown stage', { sessions: { averages: old({ stage: 'graduation' }) } }],
    ['a stage from Object', { sessions: { averages: old({ stage: 'constructor' }) } }],
    ['a missing answer', { sessions: { averages: old({ stage: 'twin' }) } }],
    ['a broken answer', { sessions: { averages: old({ stage: 'twin', answers: { first: 'yes' } }) } }],
    ['a break screen with no question', { sessions: { averages: old({ stage: 'broke' }) } }],
    ['another topic’s session', { sessions: { averages: old({ topicId: 'spam' }) } }],
  ])('starts fresh from %s', (_name, saved) => {
    expect(saveAndLoad(saved).sessions.averages).toBeUndefined()
  })
})
