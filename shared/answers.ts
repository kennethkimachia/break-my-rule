import type { Question } from './topics'

/** What a student's answer matches. Decided by code, never by AI. */
export type Outcome = 'correct' | 'wrong_rule' | 'other'

export const MAX_ANSWER_LENGTH = 24

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** A plain number, or one with thousands commas in the right places. */
const NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+`
const UNIT = String.raw`(?:%|percent|km\/h|kmh|kph|marks?|faces?|square units?|units?)?`
const SINGLE = new RegExp(`^([-+]?)(${NUMBER})${UNIT}$`)
const FRACTION = /^([-+]?)(\d{1,6})\/(\d{1,6})%?$/
const POWER = /^(\d{1,3})\^(\d{1,2})$/

/**
 * Reads one number from what a student typed. Accepts equivalent forms such
 * as 75, 75.0, 75%, 1,000, 150/2 and 2^4. Returns null for anything else.
 */
export function parseAnswer(raw: string): number | null {
  if (raw.length > MAX_ANSWER_LENGTH) return null
  const text = raw
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (s) => '^' + [...s].map((c) => SUPERSCRIPTS.indexOf(c)).join(''))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^=\s*/, '')
    .replace(/ ?([/^%]) ?/g, '$1')
    .replace(/^([-+]) /, '$1')
    .replace(/(\d) (?=[a-z])/g, '$1')

  const single = SINGLE.exec(text)
  if (single) return signed(single[1], Number(single[2]!.replaceAll(',', '')))

  const fraction = FRACTION.exec(text)
  if (fraction) {
    const bottom = Number(fraction[3])
    return bottom === 0 ? null : signed(fraction[1], Number(fraction[2]) / bottom)
  }

  const power = POWER.exec(text)
  if (power) {
    const value = Number(power[1]) ** Number(power[2])
    return Number.isSafeInteger(value) ? value : null
  }
  return null
}

function signed(sign: string | undefined, value: number): number | null {
  if (!Number.isFinite(value)) return null
  return sign === '-' && value !== 0 ? -value : value
}

export function sameNumber(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))
}

export function classify(question: Pick<Question, 'correct' | 'wrong'>, value: number): Outcome {
  if (sameNumber(value, question.correct)) return 'correct'
  if (sameNumber(value, question.wrong)) return 'wrong_rule'
  return 'other'
}
