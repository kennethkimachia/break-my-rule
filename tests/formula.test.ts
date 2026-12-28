import { describe, expect, it } from 'vitest'
import { evaluate, explains, parseFormula, write } from '../shared/formula'
import { TOPICS } from '../shared/topics'

const names = ['a', 'b', 'power_a']
const inputs = { a: 6, b: 2, power_a: 3 }
const value = (text: string) => {
  const formula = parseFormula(text, names)
  return formula && evaluate(formula, inputs)
}

describe('formula parser', () => {
  it.each([
    ['1 + 2 * 3', 7],
    ['(1 + 2) * 3', 9],
    ['10 - 4 - 3', 3],
    ['24 / 4 / 2', 3],
    ['a × b ÷ 4', 3],
    ['a − b', 4],
    ['b ^ power_a', 8],
    ['b ** power_a', 8],
    ['2 ^ 3 ^ 2', 512],
    ['-b ^ 2', -4],
    ['(-b) ^ 2', 4],
    ['2 * -3', -6],
    ['b ^ -1', 0.5],
    ['0.5 * a', 3],
    ['((a))', 6],
  ])('works out %s', (text, expected) => {
    expect(value(text)).toBeCloseTo(expected, 9)
  })

  it.each([
    '',
    ' ',
    'c + 1',
    'a b',
    '2a',
    'a +',
    '* a',
    '(a',
    'a)',
    '()',
    'a, b',
    'a = 6',
    'a; b',
    'a.b',
    'a[0]',
    'a()',
    'Math.max(a)',
    'constructor',
    '__proto__',
    'toString',
    'eval(1)',
    '`a`',
    '"a"',
    'a % b',
    'a > b',
    '1e9',
    '0x10',
    'A + B',
    '1.',
    '.5',
    'a'.repeat(121),
    '1+'.repeat(30) + '1',
    '('.repeat(20) + 'a' + ')'.repeat(20),
    '-'.repeat(20) + 'a',
  ])('refuses %j', (text) => {
    expect(parseFormula(text, names)).toBeNull()
  })

  it.each(['a / 0', 'a / (b - 2)', '2 ^ 13', '2 ^ (a * b * 2)', '9999999 ^ 12', '(-8) ^ 0.5'])(
    'gives no value for %s',
    (text) => {
      expect(value(text)).toBeNull()
    },
  )

  it.each([
    ['(a+b)/2', '(first + second) ÷ 2'],
    ['a+b/2', 'first + second ÷ 2'],
    ['a-(b-1)', 'first − (second − 1)'],
    ['a-b-1', 'first − second − 1'],
    ['a/(b*2)', 'first ÷ (second × 2)'],
    ['(a+1)^b', '(first + 1)^second'],
    ['-(a+b)', '−(first + second)'],
    ['(-a)^2', '(−first)^2'],
  ])('writes %s for reading', (text, expected) => {
    const written = write(parseFormula(text, names)!, (n) => (n === 'a' ? 'first' : 'second'))
    expect(written).toBe(expected)
  })
})

describe('checking a proposal against both answers', () => {
  const { first, twin } = TOPICS.averages.questions
  const check = (formula: string, firstAnswer: number, twinAnswer: number) =>
    explains(parseFormula(formula, Object.keys(first.named))!, [
      { inputs: first.named, answer: firstAnswer },
      { inputs: twin.named, answer: twinAnswer },
    ])

  it('accepts a formula that gives both answers', () => {
    // Weighting by the wrong class: 70, then (30 × 60 + 10 × 80) ÷ 40 = 65.
    expect(check('(count_b*average_a + count_a*average_b)/(count_a+count_b)', 70, 65)).toBe(true)
  })
  it('rejects a formula that gives only one of them', () => {
    expect(check('(average_a+average_b)/2', 70, 65)).toBe(false)
  })
  it('allows for rounding only as far as the student rounded', () => {
    const formula = '(average_a + average_b)/2 + (count_b - count_a)/6' // 70, then 73.33…
    expect(check(formula, 70, 73.33)).toBe(true)
    expect(check(formula, 70, 73.3)).toBe(true)
    expect(check(formula, 70, 73)).toBe(false)
    expect(check(formula, 70, 73.4)).toBe(false)
  })
  it('rejects formulas made to fit', () => {
    expect(check('70', 70, 70)).toBe(false)
    expect(check('70 + 0*count_a', 70, 70)).toBe(false)
    expect(check('65 + (count_a - 10)/2', 70, 65)).toBe(false)
  })
})
