/**
 * The rule engine: every topic holds the inputs of its questions plus two
 * functions, the correct rule and a common wrong rule. Answers are always
 * computed from the inputs, never stored.
 */

export const TOPIC_IDS = ['averages', 'powers', 'speed', 'die', 'area', 'spam'] as const
export type TopicId = (typeof TOPIC_IDS)[number]

export const QUESTION_IDS = ['first', 'twin', 'backup', 'final'] as const
export type QuestionId = (typeof QUESTION_IDS)[number]

/** One segment of a proportional bar, used to picture why a rule broke. */
export interface BarPart {
  size: number
  label: string
}

export type Picture =
  | { kind: 'bar'; caption: string; parts: BarPart[] }
  | { kind: 'faces'; caption: string; a: number[]; b: number[]; aLabel: string; bLabel: string }
  | { kind: 'line'; caption: string; slope: number; intercept: number; from: number; to: number }

/** A question with everything computed, ready to show or to send to the coach. */
export interface Question {
  topicId: TopicId
  id: QuestionId
  prompt: string
  /** Optional maths shown under the prompt, as TeX. */
  tex?: string
  /** A few words that fit on a narrow card. */
  short: string
  correct: number
  wrong: number
  /** The wrong rule's calculation, e.g. "(60 + 80) ÷ 2 = 70". */
  wrongWorking: string
  /** The correct method, one step per line. */
  steps: string[]
  /** The correct calculation as TeX. */
  stepsTex: string
  /** One question that points at why the wrong rule breaks. */
  whyQuestion: string
  /** An extra thought to leave the student with, before the next question. */
  note?: string
  /** Why the wrong rule does or does not work on this question. */
  why: string
  picture?: Picture
  /** Named inputs an AI-proposed formula may use. Empty when not supported. */
  named: Record<string, number>
}

interface TopicSpec<I> {
  id: TopicId
  title: string
  level: string
  blurb: string
  unit: string
  /** Plain-text spelling of the unit for running text, e.g. "48 km/h". */
  suffix: string
  answerHint: string
  /** Completes "It looks like you may have …". */
  wrongDid: string
  /** Completes "This is what you get if you …". */
  wrongDo: string
  wrongRule: string
  correctRule: string
  /** What each named input means, in words a student would use. */
  names: Record<string, string>
  inputs: Record<QuestionId, I>
  correct(i: I): number
  wrong(i: I): number
  build(i: I): Omit<Question, 'topicId' | 'id' | 'correct' | 'wrong'>
}

export interface Topic extends Omit<TopicSpec<never>, 'inputs' | 'correct' | 'wrong' | 'build'> {
  questions: Record<QuestionId, Question>
}

function defineTopic<I>(spec: TopicSpec<I>): Topic {
  const { inputs, correct, wrong, build, ...rest } = spec
  const make = (id: QuestionId): Question => ({
    topicId: spec.id,
    id,
    correct: correct(inputs[id]),
    wrong: wrong(inputs[id]),
    ...build(inputs[id]),
  })
  return {
    ...rest,
    questions: { first: make('first'), twin: make('twin'), backup: make('backup'), final: make('final') },
  }
}

/** Rounds for display only, so 1/3 does not fill the screen. */
export function show(n: number): string {
  const rounded = Math.round(n * 100) / 100
  return rounded.toLocaleString('en-GB', { maximumFractionDigits: 2 }).replace('-', '−')
}

const plural = (n: number, word: string) => `${show(n)} ${word}${n === 1 ? '' : 's'}`

const superscript = (n: number) =>
  String(n)
    .split('')
    .map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])
    .join('')

// ---------------------------------------------------------------- averages

interface AveragesInput {
  countA: number
  averageA: number
  countB: number
  averageB: number
}

const averages = defineTopic<AveragesInput>({
  id: 'averages',
  title: 'Averages',
  level: 'Ages 13–14',
  blurb: 'Two classes sit the same test. What is the average for everyone?',
  unit: 'marks',
  suffix: '',
  answerHint: 'Type a number, such as 65.',
  wrongDid: 'averaged the two averages',
  wrongDo: 'average the two averages',
  wrongRule: 'Average the averages',
  correctRule: 'Add up everyone’s marks, then divide by the number of people.',
  names: {
    count_a: 'students in Class A',
    average_a: 'Class A’s average',
    count_b: 'students in Class B',
    average_b: 'Class B’s average',
  },
  inputs: {
    first: { countA: 20, averageA: 60, countB: 20, averageB: 80 },
    twin: { countA: 10, averageA: 60, countB: 30, averageB: 80 },
    backup: { countA: 30, averageA: 50, countB: 10, averageB: 90 },
    final: { countA: 5, averageA: 50, countB: 15, averageB: 90 },
  },
  correct: (i) => (i.countA * i.averageA + i.countB * i.averageB) / (i.countA + i.countB),
  wrong: (i) => (i.averageA + i.averageB) / 2,
  build(i) {
    const totalA = i.countA * i.averageA
    const totalB = i.countB * i.averageB
    const people = i.countA + i.countB
    const same = i.countA === i.countB
    const bigger = i.countA > i.countB ? 'Class A' : 'Class B'
    return {
      prompt: `Two classes take the same test. Class A has ${i.countA} students, and their average mark is ${i.averageA}. Class B has ${i.countB} students, and their average mark is ${i.averageB}. What is the average mark of all ${people} students together?`,
      short: `${i.countA} students at ${i.averageA}, ${i.countB} at ${i.averageB}`,
      wrongWorking: `(${i.averageA} + ${i.averageB}) ÷ 2 = ${show((i.averageA + i.averageB) / 2)}`,
      steps: [
        `Class A’s marks add up to ${i.countA} × ${i.averageA} = ${show(totalA)}.`,
        `Class B’s marks add up to ${i.countB} × ${i.averageB} = ${show(totalB)}.`,
        `That is ${show(totalA + totalB)} marks shared between ${people} students: ${show(totalA + totalB)} ÷ ${people} = ${show((totalA + totalB) / people)}.`,
      ],
      stepsTex: `\\frac{${i.countA} \\times ${i.averageA} + ${i.countB} \\times ${i.averageB}}{${i.countA} + ${i.countB}} = ${(totalA + totalB) / people}`,
      whyQuestion:
        'Look at both questions. What changed about the two classes, and which way would that pull the average?',
      why: same
        ? 'Both classes were the same size, so each average counted equally.'
        : `${bigger} has more students, so its marks pull the overall average towards its own.`,
      picture: {
        kind: 'bar',
        caption: `All ${people} students, split by class`,
        parts: [
          { size: i.countA, label: `${i.countA} students at ${i.averageA}` },
          { size: i.countB, label: `${i.countB} students at ${i.averageB}` },
        ],
      },
      named: { count_a: i.countA, average_a: i.averageA, count_b: i.countB, average_b: i.averageB },
    }
  },
})

// ------------------------------------------------------------------ powers

interface PowersInput {
  base: number
  powerA: number
  powerB: number
}

const powers = defineTopic<PowersInput>({
  id: 'powers',
  title: 'Powers',
  level: 'Ages 14–16',
  blurb: 'Multiply two powers of the same number.',
  unit: '',
  suffix: '',
  answerHint: 'Type a number, such as 100.',
  wrongDid: 'multiplied the two powers',
  wrongDo: 'multiply the two powers',
  wrongRule: 'Multiply the powers',
  correctRule: 'When you multiply powers of the same number, add the powers.',
  names: {
    base: 'the big number',
    power_a: 'the first power',
    power_b: 'the second power',
  },
  inputs: {
    first: { base: 2, powerA: 2, powerB: 2 },
    twin: { base: 2, powerA: 3, powerB: 2 },
    backup: { base: 3, powerA: 2, powerB: 3 },
    final: { base: 2, powerA: 4, powerB: 3 },
  },
  correct: (i) => i.base ** i.powerA * i.base ** i.powerB,
  wrong: (i) => i.base ** (i.powerA * i.powerB),
  build(i) {
    const long = (n: number) => Array<number>(n).fill(i.base).join(' × ')
    const written = `${i.base}${superscript(i.powerA)} × ${i.base}${superscript(i.powerB)}`
    const sum = i.powerA + i.powerB
    const product = i.powerA * i.powerB
    return {
      prompt: 'Work this out. Give your answer as an ordinary number.',
      tex: `${i.base}^{${i.powerA}} \\times ${i.base}^{${i.powerB}}`,
      short: written,
      wrongWorking: `${i.base}${superscript(product)} = ${show(i.base ** product)}`,
      steps: [
        `${i.base}${superscript(i.powerA)} means ${long(i.powerA)}.`,
        `${i.base}${superscript(i.powerB)} means ${long(i.powerB)}.`,
        `Multiply them and you have ${sum} lots of ${i.base} in a row: ${i.base}${superscript(sum)} = ${show(i.base ** sum)}.`,
      ],
      stepsTex: `${i.base}^{${i.powerA}} \\times ${i.base}^{${i.powerB}} = ${i.base}^{${i.powerA} + ${i.powerB}} = ${i.base ** sum}`,
      whyQuestion: `Write ${written} out in full, as a row of ${i.base}s multiplied together. How many ${i.base}s are there?`,
      why:
        sum === product
          ? `${i.powerA} + ${i.powerB} and ${i.powerA} × ${i.powerB} are both ${sum}, so adding and multiplying the powers give the same thing.`
          : `${i.powerA} + ${i.powerB} is ${sum}, but ${i.powerA} × ${i.powerB} is ${product}. There are only ${sum} lots of ${i.base} to multiply.`,
      named: { base: i.base, power_a: i.powerA, power_b: i.powerB },
    }
  },
})

// ------------------------------------------------------------------- speed

type SpeedInput =
  | { by: 'time'; hours1: number; speed1: number; hours2: number; speed2: number }
  | { by: 'distance'; km1: number; speed1: number; km2: number; speed2: number }

function journey(i: SpeedInput) {
  const hours1 = i.by === 'time' ? i.hours1 : i.km1 / i.speed1
  const hours2 = i.by === 'time' ? i.hours2 : i.km2 / i.speed2
  const km1 = i.by === 'time' ? i.hours1 * i.speed1 : i.km1
  const km2 = i.by === 'time' ? i.hours2 * i.speed2 : i.km2
  return { hours1, hours2, km1, km2 }
}

const speed = defineTopic<SpeedInput>({
  id: 'speed',
  title: 'Average speed',
  level: 'Ages 14–16',
  blurb: 'A journey in two parts, at two speeds. How fast was it overall?',
  unit: 'km/h',
  suffix: '\u00a0km/h',
  answerHint: 'Type a number, such as 55.',
  wrongDid: 'averaged the two speeds',
  wrongDo: 'average the two speeds',
  wrongRule: 'Average the speeds',
  correctRule: 'Average speed is the total distance divided by the total time.',
  names: {
    speed_1: 'the first speed',
    speed_2: 'the second speed',
    distance_1: 'the first distance',
    distance_2: 'the second distance',
    time_1: 'the first time',
    time_2: 'the second time',
  },
  inputs: {
    first: { by: 'time', hours1: 1, speed1: 60, hours2: 1, speed2: 40 },
    twin: { by: 'distance', km1: 60, speed1: 60, km2: 60, speed2: 40 },
    backup: { by: 'distance', km1: 60, speed1: 20, km2: 60, speed2: 60 },
    final: { by: 'distance', km1: 30, speed1: 30, km2: 30, speed2: 60 },
  },
  correct(i) {
    const j = journey(i)
    return (j.km1 + j.km2) / (j.hours1 + j.hours2)
  },
  wrong: (i) => (i.speed1 + i.speed2) / 2,
  build(i) {
    const j = journey(i)
    const km = j.km1 + j.km2
    const hours = j.hours1 + j.hours2
    const slower = i.speed1 < i.speed2 ? i.speed1 : i.speed2
    return {
      prompt:
        i.by === 'time'
          ? `A driver travels for ${plural(i.hours1, 'hour')} at ${i.speed1} km/h, then for ${plural(i.hours2, 'hour')} at ${i.speed2} km/h. What is the average speed for the whole journey?`
          : `A driver travels ${i.km1} km at ${i.speed1} km/h, then another ${i.km2} km at ${i.speed2} km/h. What is the average speed for the whole journey?`,
      short:
        i.by === 'time'
          ? `${plural(i.hours1, 'hour')} at ${i.speed1} km/h, ${plural(i.hours2, 'hour')} at ${i.speed2}`
          : `${i.km1} km at ${i.speed1} km/h, ${i.km2} km at ${i.speed2}`,
      wrongWorking: `(${i.speed1} + ${i.speed2}) ÷ 2 = ${show((i.speed1 + i.speed2) / 2)}`,
      steps: [
        `The first part is ${show(j.km1)} km and takes ${plural(j.hours1, 'hour')}.`,
        `The second part is ${show(j.km2)} km and takes ${plural(j.hours2, 'hour')}.`,
        `That is ${show(km)} km in ${plural(hours, 'hour')}: ${show(km)} ÷ ${show(hours)} = ${show(km / hours)} km/h.`,
      ],
      stepsTex: `\\frac{${j.km1} + ${j.km2}\\text{ km}}{${j.hours1} + ${j.hours2}\\text{ hours}} = ${km / hours}\\text{ km/h}`,
      whyQuestion: 'How long did the driver spend at each speed? What does that do to the average?',
      why:
        j.hours1 === j.hours2
          ? 'The driver spent the same time at each speed, so each speed counted equally.'
          : `The driver spent longer at ${slower} km/h, so the slower speed counts for more.`,
      picture: {
        kind: 'bar',
        caption: 'Time spent at each speed',
        parts: [
          { size: j.hours1, label: `${plural(j.hours1, 'hour')} at ${i.speed1} km/h` },
          { size: j.hours2, label: `${plural(j.hours2, 'hour')} at ${i.speed2} km/h` },
        ],
      },
      named: {
        speed_1: i.speed1,
        speed_2: i.speed2,
        distance_1: j.km1,
        distance_2: j.km2,
        time_1: j.hours1,
        time_2: j.hours2,
      },
    }
  },
})

// --------------------------------------------------------------------- die

interface FaceRule {
  label: string
  test: (face: number) => boolean
}

interface DieInput {
  a: FaceRule
  b: FaceRule
}

const FACES = [1, 2, 3, 4, 5, 6]
const exactly = (n: number): FaceRule => ({ label: `a ${n}`, test: (f) => f === n })
const even: FaceRule = { label: 'even', test: (f) => f % 2 === 0 }
const odd: FaceRule = { label: 'odd', test: (f) => f % 2 === 1 }
const greaterThan = (n: number): FaceRule => ({ label: `greater than ${n}`, test: (f) => f > n })
const lessThan = (n: number): FaceRule => ({ label: `less than ${n}`, test: (f) => f < n })

function listOf(ns: number[]): string {
  if (ns.length === 0) return 'none'
  if (ns.length === 1) return String(ns[0])
  return `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`
}

const die = defineTopic<DieInput>({
  id: 'die',
  title: 'Counting with “or”',
  level: 'Ages 16–18',
  blurb: 'How many faces of a die fit one description or another?',
  unit: 'faces',
  suffix: '',
  answerHint: 'Type a whole number from 0 to 6.',
  wrongDid: 'added the two counts together',
  wrongDo: 'add the two counts together',
  wrongRule: 'Add the two counts',
  correctRule: 'Add the two counts, then take away anything you counted twice.',
  names: {},
  inputs: {
    first: { a: exactly(2), b: exactly(5) },
    twin: { a: even, b: greaterThan(4) },
    backup: { a: lessThan(5), b: even },
    final: { a: odd, b: greaterThan(3) },
  },
  correct: (i) => FACES.filter((f) => i.a.test(f) || i.b.test(f)).length,
  wrong: (i) => FACES.filter(i.a.test).length + FACES.filter(i.b.test).length,
  build(i) {
    const a = FACES.filter(i.a.test)
    const b = FACES.filter(i.b.test)
    const both = FACES.filter((f) => i.a.test(f) && i.b.test(f))
    const either = FACES.filter((f) => i.a.test(f) || i.b.test(f))
    return {
      prompt: `An ordinary die has 6 faces, numbered 1 to 6. How many of the 6 faces are ${i.a.label}, or ${i.b.label}?`,
      short: `${i.a.label}, or ${i.b.label}`,
      wrongWorking: `${a.length} + ${b.length} = ${a.length + b.length}`,
      steps: [
        `Faces that are ${i.a.label}: ${listOf(a)}. That is ${a.length}.`,
        `Faces that are ${i.b.label}: ${listOf(b)}. That is ${b.length}.`,
        both.length === 0
          ? `No face is in both lists, so the answer is ${a.length} + ${b.length} = ${either.length}.`
          : `${listOf(both)} ${both.length === 1 ? 'is' : 'are'} in both lists, so count ${both.length === 1 ? 'it' : 'them'} once: ${a.length} + ${b.length} − ${both.length} = ${either.length}.`,
      ],
      stepsTex: `${a.length} + ${b.length} - ${both.length} = ${either.length}`,
      whyQuestion: 'List the faces that fit each description. What do you notice when you compare the two lists?',
      why:
        both.length === 0
          ? 'No face fits both descriptions, so nothing gets counted twice.'
          : `${listOf(both)} ${both.length === 1 ? 'fits' : 'fit'} both descriptions, so adding counts ${both.length === 1 ? 'it' : 'them'} twice.`,
      picture: { kind: 'faces', caption: 'Which faces fit?', a, b, aLabel: i.a.label, bLabel: i.b.label },
      named: {},
    }
  },
})

// -------------------------------------------------------------------- area

interface AreaInput {
  slope: number
  intercept: number
  from: number
  to: number
}

/** Integral of slope·x + intercept between two points. */
function integral(i: AreaInput, from = i.from, to = i.to): number {
  return (i.slope * (to * to - from * from)) / 2 + i.intercept * (to - from)
}

function crossing(i: AreaInput): number | null {
  const x = -i.intercept / i.slope
  return x > i.from && x < i.to ? x : null
}

function lineName(i: AreaInput): string {
  const x = i.slope === 1 ? 'x' : `${i.slope}x`
  if (i.intercept === 0) return `y = ${x}`
  return `y = ${x} ${i.intercept < 0 ? '−' : '+'} ${Math.abs(i.intercept)}`
}

const area = defineTopic<AreaInput>({
  id: 'area',
  title: 'Area under a line',
  level: 'College',
  blurb: 'Find the total area between a line and the x-axis.',
  unit: 'square units',
  suffix: '',
  answerHint: 'Type a number, such as 12.',
  wrongDid: 'worked out the integral and used that as the area',
  wrongDo: 'use the integral as the area',
  wrongRule: 'Area is just the integral',
  correctRule:
    'Find where the line crosses the axis, work out the area on each side, and add both as positive amounts.',
  names: {},
  inputs: {
    first: { slope: 1, intercept: 0, from: 0, to: 4 },
    twin: { slope: 1, intercept: -2, from: 0, to: 4 },
    backup: { slope: 2, intercept: -4, from: 0, to: 4 },
    final: { slope: 1, intercept: -1, from: 0, to: 4 },
  },
  correct(i) {
    const x = crossing(i)
    if (x === null) return Math.abs(integral(i))
    return Math.abs(integral(i, i.from, x)) + Math.abs(integral(i, x, i.to))
  },
  wrong: (i) => integral(i),
  build(i) {
    const x = crossing(i)
    const name = lineName(i)
    const texName = name.replace('−', '-')
    const expression = texName.replace('y = ', '')
    const below = x === null ? 0 : Math.abs(integral(i, i.from, x))
    const above = x === null ? Math.abs(integral(i)) : Math.abs(integral(i, x, i.to))
    return {
      prompt: `Here is a line. Find the total area between the line and the x-axis, from x = ${i.from} to x = ${i.to}. “Total area” means all of the space between the line and the axis, wherever the line goes.`,
      tex: texName,
      short: `${name}, from ${i.from} to ${i.to}`,
      wrongWorking: `The integral from ${i.from} to ${i.to} is ${show(integral(i))}`,
      steps:
        x === null
          ? [
              `From x = ${i.from} to x = ${i.to} the line never goes below the axis.`,
              `The space is one triangle, ${i.to - i.from} wide and ${i.slope * i.to + i.intercept} tall.`,
              `Its area is ½ × ${i.to - i.from} × ${i.slope * i.to + i.intercept} = ${show(above)}.`,
            ]
          : [
              `The line crosses the axis at x = ${show(x)}.`,
              `Below the axis, from ${i.from} to ${show(x)}, there is a triangle with area ${show(below)}. The integral counts it as −${show(below)}.`,
              `Above the axis, from ${show(x)} to ${i.to}, there is a triangle with area ${show(above)}.`,
              `The total area is ${show(below)} + ${show(above)} = ${show(below + above)}.`,
            ],
      stepsTex:
        x === null
          ? `\\int_{${i.from}}^{${i.to}} (${expression})\\,dx = ${above}`
          : `\\int_{${i.from}}^{${i.to}} |${expression}|\\,dx = ${below} + ${above} = ${below + above}`,
      whyQuestion: 'Where is the line below the x-axis? What does an integral do with the space down there?',
      why:
        x === null
          ? 'The line never goes below the axis, so the integral and the total area are the same.'
          : `Part of the line is below the axis. The integral counts that part as negative, so it cancels out some of the area.`,
      picture: {
        kind: 'line',
        caption: `${name}, from x = ${i.from} to x = ${i.to}`,
        slope: i.slope,
        intercept: i.intercept,
        from: i.from,
        to: i.to,
      },
      named: {},
    }
  },
})

// -------------------------------------------------------------------- spam

interface SpamInput {
  total: number
  spam: number
  percentRight: number
}

function flagged(i: SpamInput) {
  const real = i.total - i.spam
  return {
    real,
    spamFlagged: (i.spam * i.percentRight) / 100,
    realFlagged: (real * (100 - i.percentRight)) / 100,
  }
}

const spam = defineTopic<SpamInput>({
  id: 'spam',
  title: 'The spam filter',
  level: 'College',
  blurb: 'A filter is right most of the time. How far can you trust its flags?',
  unit: '%',
  suffix: '%',
  answerHint: 'Type a percentage, such as 35 or 35%.',
  wrongDid: 'used the filter’s accuracy as the answer',
  wrongDo: 'use the filter’s accuracy as the answer',
  wrongRule: 'The filter’s accuracy is the answer',
  correctRule: 'Count every flagged email, right or wrong, then find what share of them are spam.',
  names: {
    total: 'all emails',
    spam: 'spam emails',
    real: 'real emails',
    percent_right: 'the percentage the filter gets right',
  },
  inputs: {
    first: { total: 1000, spam: 500, percentRight: 90 },
    twin: { total: 1000, spam: 100, percentRight: 90 },
    backup: { total: 1000, spam: 200, percentRight: 80 },
    final: { total: 1000, spam: 250, percentRight: 90 },
  },
  correct(i) {
    const f = flagged(i)
    return (100 * f.spamFlagged) / (f.spamFlagged + f.realFlagged)
  },
  wrong: (i) => i.percentRight,
  build(i) {
    const f = flagged(i)
    const all = f.spamFlagged + f.realFlagged
    const wrongPercent = 100 - i.percentRight
    return {
      prompt: `An email filter checks ${show(i.total)} emails. ${i.spam} are spam and ${f.real} are real. The filter is right ${i.percentRight}% of the time on spam, and right ${i.percentRight}% of the time on real email. It flags every email it thinks is spam. What percentage of the flagged emails are actually spam?`,
      short: `${i.percentRight}% right, ${i.spam} of ${show(i.total)} are spam`,
      wrongWorking: `The filter is ${i.percentRight}% right, so ${i.percentRight}%`,
      steps: [
        `Spam that gets flagged: ${i.percentRight}% of ${i.spam} = ${show(f.spamFlagged)}.`,
        `Real email flagged by mistake: ${wrongPercent}% of ${f.real} = ${show(f.realFlagged)}.`,
        `So ${show(all)} emails are flagged and ${show(f.spamFlagged)} of them are spam: ${show(f.spamFlagged)} ÷ ${show(all)} = ${show((100 * f.spamFlagged) / all)}%.`,
      ],
      stepsTex: `\\frac{${f.spamFlagged}}{${f.spamFlagged} + ${f.realFlagged}} = ${(100 * f.spamFlagged) / all}\\%`,
      whyQuestion: 'How many real emails get flagged by mistake? Compare that with the spam it catches.',
      note:
        i.spam === f.real
          ? `The answer matches the filter’s ${i.percentRight}% only because half the emails are spam. What if fewer were?`
          : undefined,
      why:
        i.spam === f.real
          ? 'There was as much spam as real email, so the mistakes on each side balanced out.'
          : `There is much more real email than spam, so even a small share of mistakes adds ${show(f.realFlagged)} wrong flags.`,
      picture: {
        kind: 'bar',
        caption: `All ${show(all)} flagged emails`,
        parts: [
          { size: f.spamFlagged, label: `${show(f.spamFlagged)} spam` },
          { size: f.realFlagged, label: `${show(f.realFlagged)} real, flagged by mistake` },
        ],
      },
      named: { total: i.total, spam: i.spam, real: f.real, percent_right: i.percentRight },
    }
  },
})

export const TOPICS: Record<TopicId, Topic> = { averages, powers, speed, die, area, spam }

export function isTopicId(value: unknown): value is TopicId {
  return typeof value === 'string' && (TOPIC_IDS as readonly string[]).includes(value)
}

export function isQuestionId(value: unknown): value is QuestionId {
  return typeof value === 'string' && (QUESTION_IDS as readonly string[]).includes(value)
}
