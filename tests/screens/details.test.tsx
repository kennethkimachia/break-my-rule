import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { missedFirst, nextPractice, reduce, type FlowState } from '../../shared/flow'
import { headline, story } from '../../shared/story'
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

describe('saved practice', () => {
  const summary = everyStep('averages').find((s) => s.to.stage === 'summary')!.to
  const reload = (session: object) =>
    saveAndLoad({ sessions: { averages: session }, finished: {} }).sessions.averages as FlowState
  const key = nextPractice(summary, () => 0)!
  const given = { value: 1, outcome: 'other' }

  it.each([
    ['a question that no longer exists', { stage: 'practice', practice: [{ key: 'gone' }] }],
    ['no list', { stage: 'practice' }],
    ['an empty list', { stage: 'practice_done', practice: [] }],
    ['a list that is not one', { stage: 'summary', practice: 'yes' }],
    ['a broken answer', { stage: 'practice_done', practice: [{ key, given: 'yes' }] }],
    ['an answer before it was given', { stage: 'practice', practice: [{ key, given }] }],
    ['a missing answer', { stage: 'practice_done', practice: [{ key }] }],
    ['an entry that is not one', { stage: 'summary', practice: [null] }],
    ['broken history', { stage: 'summary', seen: [1] }],
  ])('goes back to the summary from %s', (_name, extra) => {
    const loaded = reload({ ...summary, ...extra })
    expect(loaded).toEqual(summary)
    expect(render(loaded)).toContain('Try another one')
  })

  it('keeps a practice question that is waiting for an answer', () => {
    const state = reduce(summary, { type: 'practice', key })
    expect(reload(state)).toEqual(state)
  })
})

describe('describing practice', () => {
  const missed = everyStep('averages').find(
    (s) => s.to.stage === 'summary' && s.to.answers.final?.outcome === 'other',
  )!.to
  const entry = (outcome: 'correct' | 'other') => ({ key: 'k', given: { value: 1, outcome } })
  it.each([
    [['correct'], 'You then tried a practice question and got it.'],
    [['other'], 'You then tried a practice question, which didn’t work out.'],
    [['other', 'correct', 'other'], 'You then tried 3 practice questions and got 1 right.'],
    [['correct', 'correct'], 'You then tried 2 practice questions and got both right.'],
    [['correct', 'correct', 'correct'], 'You then tried 3 practice questions and got them all right.'],
    [['other', 'other'], 'You then tried 2 practice questions, but they didn’t work out this time.'],
  ] as [('correct' | 'other')[], string][])('%j', (outcomes, words) => {
    const state = { ...missed, practice: outcomes.map(entry) }
    expect(story(state).endsWith(words)).toBe(true)
    expect(headline(state).includes('got a new one right')).toBe(outcomes.at(-1) === 'correct')
  })
})

describe('students who cannot explain their method', () => {
  it.each(['method', 'probe'])('offers a quiet way on from the %s screen', (stage) => {
    const html = render(everyStep('averages').find((s) => s.to.stage === stage)!.to)
    expect(html).toContain('I’m not sure how to explain it')
    expect(html).not.toContain('>Skip<')
  })
})
