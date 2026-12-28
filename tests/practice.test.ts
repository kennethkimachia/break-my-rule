import katex from 'katex'
import { describe, expect, it } from 'vitest'
import { sameNumber } from '../shared/answers'
import { nextPractice, reduce, start, type FlowState } from '../shared/flow'
import { QUESTION_IDS, TOPICS, TOPIC_IDS, type Question, type TopicId } from '../shared/topics'

/** The same made-up "random" numbers every run, so a failure can be repeated. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const atSummary = (id: TopicId): FlowState => ({ ...start(id), stage: 'summary' })
const places: Record<TopicId, number> = { averages: 0, powers: 0, speed: 0, die: 0, area: 1, spam: 0 }

/** Practises until there are no questions left, missing every one. */
function untilNoneLeft(id: TopicId, seed: number): Question[] {
  const random = seeded(seed)
  const asked: Question[] = []
  let state = atSummary(id)
  for (let key = nextPractice(state, random); key !== null; key = nextPractice(state, random)) {
    state = reduce(state, { type: 'practice', key })
    expect(state.stage).toBe('practice')
    asked.push(TOPICS[id].practice(key)!)
    state = reduce(state, { type: 'answer', value: 98765 })
    expect(state.stage).toBe('practice_done')
  }
  return asked
}

describe.each(TOPIC_IDS)('%s practice', (id) => {
  const size = TOPICS[id].practiceKeys().length

  it('checks at least 200 generated questions, and every question there is', () => {
    const fixed = QUESTION_IDS.map((q) => TOPICS[id].questions[q])
    const met = new Set<string>()
    let checked = 0
    for (let seed = 1; checked < 200 || met.size < size; seed++) {
      const asked = untilNoneLeft(id, seed)
      // Nothing repeats within one student's practice, by numbers or by wording.
      expect(new Set(asked.map((q) => q.identity)).size).toBe(asked.length)
      expect(new Set(asked.map((q) => `${q.prompt} ${q.tex}`)).size).toBe(asked.length)
      for (const q of asked) {
        checked++
        met.add(q.identity)
        expect(q.id).toBe('practice')
        expect(sameNumber(q.correct, Number(q.correct.toFixed(places[id]))), `${q.short}: tidy`).toBe(true)
        expect(q.correct, q.short).toBeGreaterThan(0)
        expect(sameNumber(q.correct, q.wrong), `${q.short}: rules disagree`).toBe(false)
        for (const f of fixed) {
          expect(q.identity).not.toBe(f.identity)
          expect(`${q.prompt} ${q.tex}`).not.toBe(`${f.prompt} ${f.tex}`)
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(200)
    expect(met.size).toBe(size)
  })

  it('has plenty of questions, each with working that ends on the right answer', () => {
    expect(size).toBeGreaterThanOrEqual(50)
    for (const key of TOPICS[id].practiceKeys()) {
      const q = TOPICS[id].practice(key)!
      const last = q.steps.at(-1)!.replaceAll(',', '')
      expect(last).toMatch(new RegExp(`(^|\\D)${q.correct}(%| km/h)?\\.$`))
      expect(q.stepsTex).toContain(String(q.correct))
      expect(q.stepsTex).not.toMatch(/\d\.\d{4}/)
      expect(JSON.stringify(q)).not.toMatch(/NaN|undefined|Infinity|e\+/)
      for (const tex of [q.tex, q.stepsTex]) if (tex) katex.renderToString(tex, { throwOnError: true })
    }
  })

  it('remembers what has come up when the topic is done again', () => {
    let state = atSummary(id)
    const first = nextPractice(state, () => 0)!
    state = reduce(reduce(state, { type: 'practice', key: first }), { type: 'answer', value: 98765 })
    const second = nextPractice(state, () => 0)!
    // Stopping part way still counts as having seen the question.
    state = reduce(reduce(state, { type: 'practice', key: second }), { type: 'next' })
    expect(state).toMatchObject({ stage: 'summary', seen: [second] })
    expect(state.practice).toHaveLength(1)
    const again = start(id, start(id, state))
    expect(again.seen).toEqual([second, first])
    expect([first, second]).not.toContain(nextPractice({ ...again, stage: 'summary' }, () => 0))
  })

  it('ignores practice that was seen, is unknown, or comes too early', () => {
    const state = atSummary(id)
    const key = nextPractice(state, () => 0)!
    expect(reduce(state, { type: 'practice', key: 'nope' })).toBe(state)
    expect(reduce(state, { type: 'practice', key: TOPICS[id].questions.twin.identity })).toBe(state)
    const early = start(id)
    expect(reduce(early, { type: 'practice', key })).toBe(early)
    const done = reduce(reduce(state, { type: 'practice', key }), { type: 'answer', value: 1 })
    expect(reduce(done, { type: 'practice', key })).toBe(done)
  })
})
