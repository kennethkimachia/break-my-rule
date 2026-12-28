import type { Topic } from './topics'

/**
 * A small parser for formulas proposed by AI. It accepts numbers, a fixed list
 * of names, + − × ÷, powers and brackets, and nothing else. It never uses
 * eval or Function: a formula becomes a tree, and the tree is worked out here.
 */

export const MAX_FORMULA_LENGTH = 120
const MAX_TOKENS = 40
const MAX_DEPTH = 12
const MAX_EXPONENT = 12
const MAX_VALUE = 1e12

type Operator = '+' | '-' | '*' | '/' | '^'

export type Formula =
  | { kind: 'number'; value: number }
  | { kind: 'name'; name: string }
  | { kind: 'minus'; of: Formula }
  | { kind: 'binary'; op: Operator; left: Formula; right: Formula }

type Token = { kind: 'number'; value: number } | { kind: 'name'; name: string } | { kind: 'symbol'; symbol: string }

/** Splits the text into tokens, or returns null if anything unexpected appears. */
function tokenize(text: string, names: ReadonlySet<string>): Token[] | null {
  const source = text.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^')
  const pattern = /\s*(?:(\d{1,7}(?:\.\d{1,6})?)|([a-z][a-z0-9_]*)|([-+*/^()]))/gy
  const tokens: Token[] = []
  const end = source.trimEnd().length
  while (pattern.lastIndex < end) {
    const match = pattern.exec(source)
    if (!match || tokens.length >= MAX_TOKENS) return null
    if (match[1] !== undefined) tokens.push({ kind: 'number', value: Number(match[1]) })
    else if (match[2] !== undefined) {
      if (!names.has(match[2])) return null
      tokens.push({ kind: 'name', name: match[2] })
    } else tokens.push({ kind: 'symbol', symbol: match[3]! })
  }
  return tokens
}

class Invalid extends Error {}

class Parser {
  private at = 0
  private depth = 0

  constructor(private readonly tokens: Token[]) {}

  parse(): Formula {
    const formula = this.sum()
    if (this.at !== this.tokens.length) throw new Invalid()
    return formula
  }

  private take(...symbols: string[]): string | null {
    const token = this.tokens[this.at]
    if (token?.kind !== 'symbol' || !symbols.includes(token.symbol)) return null
    this.at++
    return token.symbol
  }

  private sum(): Formula {
    if (++this.depth > MAX_DEPTH) throw new Invalid()
    let left = this.product()
    for (let op = this.take('+', '-'); op; op = this.take('+', '-')) {
      left = { kind: 'binary', op: op as Operator, left, right: this.product() }
    }
    this.depth--
    return left
  }

  private product(): Formula {
    let left = this.unary()
    for (let op = this.take('*', '/'); op; op = this.take('*', '/')) {
      left = { kind: 'binary', op: op as Operator, left, right: this.unary() }
    }
    return left
  }

  private unary(): Formula {
    if (this.take('-')) {
      if (++this.depth > MAX_DEPTH) throw new Invalid()
      const of = this.unary()
      this.depth--
      return { kind: 'minus', of }
    }
    return this.power()
  }

  /** Powers group from the right, so 2^3^2 is 2^(3^2). */
  private power(): Formula {
    const base = this.atom()
    if (!this.take('^')) return base
    if (++this.depth > MAX_DEPTH) throw new Invalid()
    const right = this.unary()
    this.depth--
    return { kind: 'binary', op: '^', left: base, right }
  }

  private atom(): Formula {
    if (this.take('(')) {
      const inside = this.sum()
      if (!this.take(')')) throw new Invalid()
      return inside
    }
    const token = this.tokens[this.at++]
    if (!token || token.kind === 'symbol') throw new Invalid()
    return token
  }
}

export function parseFormula(text: string, names: Iterable<string>): Formula | null {
  if (text.length > MAX_FORMULA_LENGTH) return null
  const tokens = tokenize(text, new Set(names))
  if (!tokens || tokens.length === 0) return null
  try {
    return new Parser(tokens).parse()
  } catch (error) {
    if (error instanceof Invalid) return null
    throw error
  }
}

/** Works out a formula. Returns null for division by zero, huge numbers or large powers. */
export function evaluate(formula: Formula, inputs: Record<string, number>): number | null {
  const value = work(formula, inputs)
  return value !== null && Number.isFinite(value) && Math.abs(value) <= MAX_VALUE ? value : null
}

function work(formula: Formula, inputs: Record<string, number>): number | null {
  switch (formula.kind) {
    case 'number':
      return formula.value
    case 'name':
      return Object.hasOwn(inputs, formula.name) ? inputs[formula.name]! : null
    case 'minus': {
      const value = evaluate(formula.of, inputs)
      return value === null ? null : -value
    }
    case 'binary': {
      const left = evaluate(formula.left, inputs)
      const right = evaluate(formula.right, inputs)
      if (left === null || right === null) return null
      switch (formula.op) {
        case '+':
          return left + right
        case '-':
          return left - right
        case '*':
          return left * right
        case '/':
          return right === 0 ? null : left / right
        case '^':
          return Math.abs(right) <= MAX_EXPONENT ? left ** right : null
      }
    }
  }
}

const STRENGTH: Record<Operator, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 }
const SYMBOL = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ' }

function strength(formula: Formula): number {
  if (formula.kind === 'binary') return STRENGTH[formula.op]
  return formula.kind === 'minus' ? 3 : 5
}

/**
 * Writes a formula for reading, with each name replaced by whatever `word`
 * returns. `power` is how to write "to the power of".
 */
export function write(formula: Formula, word: (name: string) => string, power = '^'): string {
  const wrap = (part: Formula, needed: number) => {
    const text = write(part, word, power)
    return strength(part) < needed ? `(${text})` : text
  }
  switch (formula.kind) {
    case 'number':
      return String(formula.value)
    case 'name':
      return word(formula.name)
    case 'minus':
      return `−${wrap(formula.of, 4)}`
    case 'binary': {
      if (formula.op === '^') return wrap(formula.left, 5) + power + wrap(formula.right, 5)
      const mine = STRENGTH[formula.op]
      return wrap(formula.left, mine) + SYMBOL[formula.op] + wrap(formula.right, mine + 1)
    }
  }
}

function walk(formula: Formula, visit: (part: Formula) => void): void {
  visit(formula)
  if (formula.kind === 'minus') walk(formula.of, visit)
  if (formula.kind === 'binary') {
    walk(formula.left, visit)
    walk(formula.right, visit)
  }
}

/** Does this value round to what the student typed? Whole-number answers must match exactly. */
function reproduces(value: number, answer: number): boolean {
  if (Math.abs(value - answer) <= 1e-6 * Math.max(1, Math.abs(answer))) return true
  const decimals = (String(answer).split('.')[1] ?? '').length
  return decimals > 0 && Math.abs(value - answer) <= 0.5 * 10 ** -decimals + 1e-9
}

export interface Evidence {
  inputs: Record<string, number>
  answer: number
}

/** The student's answers to the first question and its twin, with the inputs of each. */
export function evidenceFor(topic: Pick<Topic, 'questions'>, first: number, twin: number): Evidence[] {
  return [
    { inputs: topic.questions.first.named, answer: first },
    { inputs: topic.questions.twin.named, answer: twin },
  ]
}

/**
 * The test every AI proposal must pass: it uses at least one named input, it
 * does not smuggle in the student's answers as numbers, and it gives exactly
 * the student's answer on every question.
 */
export function explains(formula: Formula, evidence: Evidence[]): boolean {
  let names = 0
  const numbers: number[] = []
  walk(formula, (part) => {
    if (part.kind === 'name') names++
    if (part.kind === 'number') numbers.push(part.value)
  })
  if (names === 0 || numbers.length > 3) return false
  if (numbers.some((n) => evidence.some((e) => n === Math.abs(e.answer)))) return false
  return evidence.every(({ inputs, answer }) => {
    const value = evaluate(formula, inputs)
    return value !== null && reproduces(value, answer)
  })
}
