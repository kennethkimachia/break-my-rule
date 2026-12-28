import { describe, expect, it } from 'vitest'
import {
  currentQuestion,
  isStuck,
  isVague,
  missedFirst,
  reduce,
  resultOf,
  start,
  type FlowEvent,
  type FlowState,
} from '../shared/flow'
import { TOPICS, TOPIC_IDS, type TopicId } from '../shared/topics'

const run = (topicId: TopicId, ...events: FlowEvent[]): FlowState => events.reduce(reduce, start(topicId))
const answer = (value: number): FlowEvent => ({ type: 'answer', value })
const method = (text: string): FlowEvent => ({ type: 'method', text })
const next: FlowEvent = { type: 'next' }

describe.each(TOPIC_IDS)('%s flow', (id) => {
  const { first, twin, backup, final } = TOPICS[id].questions
  const toTwin = [answer(first.correct), method('I added them and halved it')]

  it('method held up', () => {
    let s = run(id, ...toTwin, answer(twin.correct))
    expect(s.stage).toBe('held')
    s = [next, answer(final.correct)].reduce(reduce, s)
    expect(s.stage).toBe('summary')
    expect(resultOf(s)).toBe('held')
  })

  it('rule broke on the twin', () => {
    let s = run(id, ...toTwin, answer(twin.wrong))
    expect(s.stage).toBe('confirm')
    s = reduce(s, { type: 'confirm', reply: 'yes' })
    expect(s).toMatchObject({ stage: 'broke', brokeOn: 'twin', ruleShown: false, method: 'I added them and halved it' })
    expect(reduce(s, next).stage).toBe('broke') // the rule comes first
    s = [{ type: 'coach_reply', text: 'sizes changed' }, { type: 'show_rule' }, next].reduce(
      (state, e) => reduce(state, e as FlowEvent),
      s,
    )
    expect(s.stage).toBe('final')
    expect(resultOf(reduce(s, answer(final.wrong)))).toBe('broke')
  })

  it.each(['no', 'unsure'] as const)('asks for the calculation and gives the backup after "%s"', (reply) => {
    let s = run(id, ...toTwin, answer(twin.wrong), { type: 'confirm', reply })
    expect(s.stage).toBe('calculation')
    s = reduce(s, { type: 'calculation', text: '' })
    expect(s.stage).toBe('backup')
    expect(reduce(s, answer(backup.wrong))).toMatchObject({ stage: 'broke', brokeOn: 'backup' })
    expect(reduce(s, answer(backup.correct)).stage).toBe('explain')
  })

  it('unknown answer goes to the backup twin, then explains or breaks', () => {
    const s = run(id, ...toTwin, answer(999))
    expect(s.stage).toBe('backup')
    expect(reduce(s, answer(999)).stage).toBe('explain')
    expect(reduce(s, answer(backup.correct)).stage).toBe('explain')
    expect(reduce(s, answer(backup.wrong)).stage).toBe('broke')
    expect(resultOf(run(id, ...toTwin, answer(999), answer(999), next, answer(final.correct)))).toBe('unknown')
  })

  it('gives a second try at the first question, then carries on as normal', () => {
    let s = run(id, answer(999))
    expect(s.stage).toBe('first_retry')
    expect(currentQuestion(s)).toBe(first)
    s = reduce(s, answer(first.correct))
    expect(s).toMatchObject({ stage: 'method', firstTry: { value: 999 }, answers: { first: { outcome: 'correct' } } })
    expect(missedFirst(s)).toBe(false)
  })

  const missedTwice = [answer(999), answer(998), next]
  const shownHow: FlowEvent[] = [answer(999), { type: 'show_how' }, next]

  it.each([
    ['a second miss', missedTwice],
    ['"Show me how"', shownHow],
  ])('explains after %s, then goes on to the twin', (_name, events) => {
    expect(run(id, ...events.slice(0, 2)).stage).toBe('first_wrong')
    const s = run(id, ...events)
    expect(s.stage).toBe('twin')
    expect(missedFirst(s)).toBe(true)
  })

  it('after a miss: twin correct, then the final question', () => {
    const s = run(id, ...missedTwice, answer(twin.correct))
    expect(s.stage).toBe('held')
    expect(reduce(s, next).stage).toBe('final')
  })

  it('after a miss: the wrong rule keeps its usual routes', () => {
    const s = run(id, ...missedTwice, answer(twin.wrong))
    expect(s.stage).toBe('confirm')
    expect(reduce(s, { type: 'confirm', reply: 'yes' })).toMatchObject({ stage: 'broke', brokeOn: 'twin', method: '' })
    const backupNext = [
      { type: 'confirm', reply: 'no' },
      { type: 'calculation', text: '' },
    ] as FlowEvent[]
    const b = backupNext.reduce(reduce, s)
    expect(b.stage).toBe('backup')
    expect(reduce(b, answer(backup.wrong)).stage).toBe('broke')
    expect(reduce(b, answer(997)).stage).toBe('explain')
  })

  it('after a miss: any other twin answer shows steps, then the backup, then the final question', () => {
    let s = run(id, ...missedTwice, answer(997))
    expect(s.stage).toBe('twin_steps')
    s = reduce(s, next)
    expect(s.stage).toBe('backup')
    expect(reduce(s, answer(backup.correct)).stage).toBe('final')
    for (const wrong of [backup.wrong, 996]) {
      const explained = reduce(s, answer(wrong))
      expect(explained.stage).toBe('explain')
      expect(reduce(explained, next).stage).toBe('final')
    }
  })
})

describe('asking for the method', () => {
  it('asks once more when the reply is blank or vague, then moves on', () => {
    let s = run('averages', answer(70), method('idk'))
    expect(s.stage).toBe('probe')
    s = reduce(s, method(''))
    expect(s).toMatchObject({ stage: 'twin', method: 'idk' })
  })
  it('keeps the clearer reply as the student’s words', () => {
    expect(run('averages', answer(70), method(''), method('added 60 and 80')).method).toBe('added 60 and 80')
  })
  it.each(['', '  ', 'idk', 'I guessed', "I don't know.", 'maths', 'in my head', 'easy', 'dunno!'])(
    '%j is vague',
    (t) => {
      expect(isVague(t)).toBe(true)
    },
  )
  it.each(['60+80/2', 'added them up', 'multiplied the powers', 'halfway between', '4'])('%j is not vague', (t) => {
    expect(isVague(t)).toBe(false)
  })
  it('spots a stuck reply', () => {
    for (const t of ['idk', 'I’m stuck', "I don't know", '??', 'not sure']) expect(isStuck(t)).toBe(true)
    for (const t of ['more students in B', 'the sizes']) expect(isStuck(t)).toBe(false)
  })
  it('caps the length', () => {
    expect(run('averages', answer(70), method('a b '.repeat(500))).method.length).toBeLessThanOrEqual(300)
  })
})

describe('AI results only change wording', () => {
  const labels = ['correct_rule', 'wrong_rule', 'other', 'unclear'] as const
  it.each(labels)('a "%s" match never moves the student or changes an outcome', (label) => {
    const steps = [
      answer(70),
      method('added them, halved'),
      answer(70),
      { type: 'confirm', reply: 'yes' },
    ] as FlowEvent[]
    let plain = start('averages')
    let matched = start('averages')
    for (const step of steps) {
      plain = reduce(plain, step)
      matched = reduce(reduce(matched, step), { type: 'matched', method: 'added them, halved', label })
      expect({ ...matched, match: undefined }).toEqual({ ...plain, match: undefined })
    }
  })

  it('ignores a match for different words', () => {
    const s = run('averages', answer(70), method('added them, halved'))
    expect(reduce(s, { type: 'matched', method: 'something else', label: 'other' })).toBe(s)
  })

  it('stops the coach after three questions', () => {
    let s = run('averages', answer(70), method('added them, halved'), answer(70), { type: 'confirm', reply: 'yes' })
    for (let i = 0; i < 6; i++) {
      s = reduce(reduce(s, { type: 'coach_reply', text: 'hmm ok' }), { type: 'coach_question', question: 'And?' })
    }
    expect(s.coach).toHaveLength(3)
    expect(s.ruleShown).toBe(true)
  })

  it('ignores a coach question that arrives before a reply or after the rule', () => {
    const s = run('averages', answer(70), method('added them, halved'), answer(70), { type: 'confirm', reply: 'yes' })
    expect(reduce(s, { type: 'coach_question', question: 'Q' }).coach).toHaveLength(1)
    const shown = reduce(s, { type: 'show_rule' })
    expect(reduce(shown, { type: 'coach_question', question: 'Q' })).toBe(shown)
  })
})
