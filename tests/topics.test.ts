import { describe, expect, it } from 'vitest'
import { classify, parseAnswer, sameNumber } from '../shared/answers'
import { QUESTION_IDS, TOPICS, TOPIC_IDS, type QuestionId, type TopicId } from '../shared/topics'

/** The table from the brief: correct answer, then wrong-rule answer. */
const TABLE: Record<TopicId, Record<QuestionId, [correct: number, wrong: number]>> = {
  averages: { first: [70, 70], twin: [75, 70], backup: [60, 70], final: [80, 70] },
  powers: { first: [16, 16], twin: [32, 64], backup: [243, 729], final: [128, 4096] },
  speed: { first: [50, 50], twin: [48, 50], backup: [30, 40], final: [40, 45] },
  die: { first: [2, 2], twin: [4, 5], backup: [5, 7], final: [5, 6] },
  area: { first: [8, 8], twin: [4, 0], backup: [8, 0], final: [5, 4] },
  spam: { first: [90, 90], twin: [50, 90], backup: [50, 80], final: [75, 90] },
}

describe.each(TOPIC_IDS)('%s', (id) => {
  const { questions } = TOPICS[id]

  it.each(QUESTION_IDS)('computes both answers in the table for %s', (q) => {
    const [correct, wrong] = TABLE[id][q]
    expect(questions[q].correct).toBeCloseTo(correct, 9)
    expect(questions[q].wrong).toBeCloseTo(wrong, 9)
  })

  it('has rules that agree on the first question', () => {
    expect(sameNumber(questions.first.correct, questions.first.wrong)).toBe(true)
  })

  it.each(['twin', 'backup', 'final'] as const)('has rules that disagree on the %s', (q) => {
    expect(sameNumber(questions[q].correct, questions[q].wrong)).toBe(false)
  })

  it.each(QUESTION_IDS)('ends the written steps for %s on the correct answer', (q) => {
    const last = questions[q].steps.at(-1)!
    expect(last).toMatch(new RegExp(`(^|\\D)${questions[q].correct}(%| km/h)?\\.$`))
    expect(questions[q].stepsTex).toContain(String(questions[q].correct))
    expect(JSON.stringify(questions[q])).not.toMatch(/NaN|undefined|Infinity/)
  })
})

describe('parseAnswer', () => {
  it.each([
    ['75', 75],
    ['75.0', 75],
    ['75%', 75],
    [' 75 % ', 75],
    ['75 percent', 75],
    ['48 km/h', 48],
    ['48kmh', 48],
    ['1,000', 1000],
    ['4,096', 4096],
    ['.5', 0.5],
    ['75.', 75],
    ['= 75', 75],
    ['150/2', 75],
    ['2^5', 32],
    ['2⁵', 32],
    ['-4', -4],
    ['−4', -4],
    ['- 4', -4],
    ['0', 0],
    ['-0', 0],
    ['4 faces', 4],
    ['4 square units', 4],
  ])('reads %j', (raw, value) => {
    expect(parseAnswer(raw)).toBe(value)
  })

  it.each([
    '',
    ' ',
    'seventy',
    '7 5',
    '1,00',
    '1/0',
    '7e5',
    '70 or 75',
    '60+80',
    '9^99',
    'NaN',
    'Infinity',
    '1'.repeat(30),
  ])('rejects %j', (raw) => {
    expect(parseAnswer(raw)).toBeNull()
  })
})

describe('classify', () => {
  it('prefers correct when both rules agree', () => {
    expect(classify(TOPICS.averages.questions.first, 70)).toBe('correct')
  })
  it('tells correct, wrong-rule and unknown answers apart', () => {
    const twin = TOPICS.averages.questions.twin
    expect(classify(twin, 75)).toBe('correct')
    expect(classify(twin, 70)).toBe('wrong_rule')
    expect(classify(twin, 71)).toBe('other')
  })
})
