import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { classify } from '../../shared/answers'
import { currentQuestion, missedFirst, reduce, type FlowState } from '../../shared/flow'
import { headline, story } from '../../shared/story'
import type { TopicId } from '../../shared/topics'
import { Flow } from '../../src/components/Flow'
import { load } from '../../src/storage'
import { choices, everyStep, practiceSteps } from '../walk'

const nothing = () => {}
export const render = (state: FlowState) =>
  renderToString(<Flow state={state} send={nothing} open={nothing} restart={nothing} />)
    .replace(/<!-- -->/g, '')
    .replace(/&#x27;/g, "'")

export const saveAndLoad = (value: unknown) => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(value) })
  return load()
}
/** Checks that every route onward from a screen reaches another question. Remembers screens it has checked. */
function leadsToQuestion() {
  const known = new Map<string, boolean>()
  return function leads(state: FlowState): boolean {
    if (currentQuestion(state)) return true
    const key = JSON.stringify(state)
    const before = known.get(key)
    if (before !== undefined) return before
    const onward = choices(state)
      .map((event) => reduce(state, event))
      .filter((to) => to !== state)
    const result = onward.length > 0 && onward.every(leads)
    known.set(key, result)
    return result
  }
}

/** The parts of a state its screen can show. Only the break screen shows the coach, so elsewhere it is left out. */
function visible(state: FlowState): FlowState {
  if (state.stage === 'broke') return state
  const onlyOnBreak = { coach: [], coachNote: undefined, ruleShown: false }
  const typed = state.stage === 'explain' ? {} : { calculation: '' }
  return { ...state, ...onlyOnBreak, ...typed }
}

/** Each topic has its own test file, so they run at the same time. */
export function testEveryScreen(id: TopicId) {
  beforeAll(() => vi.stubGlobal('location', { pathname: '/' }))
  afterEach(() => vi.unstubAllGlobals())
  describe(`every screen in ${id}`, () => {
    const main = everyStep(id)
    // Practice after a right and a wrong last answer. The steps before make no difference to it.
    const ending = (outcome: string) =>
      main.find((s) => s.to.stage === 'summary' && s.to.answers.final?.outcome === outcome)!.to
    const practice = ['correct', 'other'].flatMap((outcome) => practiceSteps(id, ending(outcome)))
    const steps = [...main, ...practice]
    const states = [...new Map(steps.map((s) => [JSON.stringify(s.to), s.to])).values()]

    it('no wrong answer leaves the student without a next question', () => {
      const covered = new Set<string>()
      const leads = leadsToQuestion()
      for (const { from, event, to } of steps) {
        const asked = event.type === 'answer' ? currentQuestion(from) : null
        if (!asked || event.type !== 'answer' || classify(asked, event.value) === 'correct') continue
        covered.add(from.stage)
        expect(leads(to), `after a wrong answer at ${from.stage}`).toBe(true)
      }
      expect([...covered].sort()).toEqual(['backup', 'final', 'first', 'first_retry', 'practice', 'twin'])
    })

    it('shows every screen with a way forward', () => {
      const different = new Map(states.map((s) => [JSON.stringify(visible(s)), s]))
      expect(different.size).toBeGreaterThan(50)
      for (const state of different.values()) {
        const html = render(state)
        expect(html, state.stage).toMatch(/<h1/)
        expect(html, state.stage).toMatch(/<button/)
        expect(html).not.toMatch(/undefined|NaN|\[object/)
      }
    })

    it('shows the steps and offers another question after a wrong last answer', () => {
      for (const outcome of ['wrong_rule', 'other']) {
        const html = render(ending(outcome))
        expect(html).toContain('How the last one works')
        expect(html.indexOf('Try another one')).toBeGreaterThan(html.indexOf('How the last one works'))
        expect(html.indexOf('Try another one')).toBeLessThan(html.indexOf('What happened'))
      }
    })

    it('offers optional practice after a correct last answer', () => {
      const html = render(ending('correct'))
      expect(html).toContain('It is optional')
      expect(html).toContain('Try another one')
      expect(html).not.toContain('How the last one works')
    })

    it('shows steps after a missed practice question, and always offers another', () => {
      const done = practice.map((s) => s.to).filter((s) => s.stage === 'practice_done')
      expect(done).toHaveLength(6)
      for (const state of done) {
        const html = render(state)
        const right = state.practice!.at(-1)!.given!.outcome === 'correct'
        expect(html.includes('Step by step')).toBe(!right)
        expect(html).toContain('Try another one')
        expect(html).toContain('Finish')
      }
    })

    it('survives a refresh at every step', () => {
      expect(states.length).toBeGreaterThan(50)
      const lost = states.filter((state) => {
        const loaded = saveAndLoad({ sessions: { [id]: state }, finished: {} }).sessions[id]
        return JSON.stringify(loaded) !== JSON.stringify(state)
      })
      expect(lost).toEqual([])
    })

    it('never says the rule worked for a student who missed the first question', () => {
      const missed = states.filter((s) => missedFirst(s) && s.stage === 'broke')
      expect(missed.length).toBeGreaterThan(0)
      for (const state of missed) {
        const html = render(state)
        expect(html).toContain('This rule would give the right answer here, but only by luck')
        expect(html).not.toMatch(/It worked here|worked the first time/)
        expect(html).not.toContain('Your method, in your words')
        expect(html.includes('in your words')).toBe(state.calculation !== '')
      }
    })

    it('does not reveal the answer on the retry screen', () => {
      const retry = states.find((s) => s.stage === 'first_retry')!
      const html = render(retry)
      expect(html).toContain('Not quite')
      expect(html).toContain('Show me how')
      expect(html).not.toMatch(/correct answer|How it works/i)
    })

    it('makes "new numbers" the main button after the explanation', () => {
      const html = render(states.find((s) => s.stage === 'first_wrong')!)
      expect(html).toContain('How it works')
      expect(html).toContain('Now try it with new numbers')
      expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Try another topic<\/a>/)
    })

    it('describes what happened honestly', () => {
      const ends = states.filter((s) => s.stage === 'summary')
      expect(ends.length).toBeGreaterThan(10)
      for (const state of ends) {
        const words = `${headline(state)} ${story(state)}`
        expect(words).not.toMatch(/fail|understand|master|misconception|perfect/i)
        expect(story(state).startsWith('You missed the first one')).toBe(missedFirst(state))
        if (missedFirst(state)) expect(headline(state)).not.toContain('every time')
      }
    })
  })
}
