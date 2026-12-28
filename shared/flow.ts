import { classify, type Outcome } from './answers'
import { evidenceFor, explains, parseFormula } from './formula'
import { TOPICS, type Question, type QuestionId, type TopicId } from './topics'

/**
 * The student flow as a pure state machine. Code decides every branch.
 * The AI fields (match, idea, coach source) only ever change wording.
 */

/** `first_wrong` is the explanation shown after a second miss or "Show me how". It leads on to the twin. */
export type Stage =
  | 'first'
  | 'first_retry'
  | 'first_wrong'
  | 'method'
  | 'probe'
  | 'twin'
  | 'held'
  | 'confirm'
  | 'calculation'
  | 'twin_steps'
  | 'backup'
  | 'broke'
  | 'explain'
  | 'final'
  | 'summary'
  | 'practice'
  | 'practice_done'

export type MatchLabel = 'correct_rule' | 'wrong_rule' | 'other' | 'unclear'
export type Reply = 'yes' | 'no' | 'unsure'

export interface GivenAnswer {
  value: number
  outcome: Outcome
}

/** One generated question. No answer yet means it is the one on screen. */
export interface Practice {
  key: string
  given?: GivenAnswer
}

export interface CoachTurn {
  question: string
  /** True when the question was written by AI rather than in advance. */
  byAi: boolean
  reply?: string
}

export interface FlowState {
  topicId: TopicId
  stage: Stage
  answers: Partial<Record<QuestionId, GivenAnswer>>
  /** A wrong first try at the first question, when there was a second. `answers.first` holds the latest try. */
  firstTry?: GivenAnswer
  /** The student's own words, or empty if they skipped. */
  method: string
  calculation: string
  confirmed?: Reply
  /** The question on which the student's answer matched the wrong rule. */
  brokeOn?: 'twin' | 'backup'
  coach: CoachTurn[]
  /** A closing remark from the coach that asks nothing. */
  coachNote?: string
  ruleShown: boolean
  match?: MatchLabel
  /** A formula that code has checked against both of the student's answers. */
  idea?: string
  ideaReply?: Reply
  /** Optional questions after the final one, oldest first. */
  practice?: Practice[]
  /** Practice questions this student has met before, so they do not come up again. */
  seen?: string[]
}

export type FlowEvent =
  | { type: 'answer'; value: number }
  | { type: 'show_how' }
  | { type: 'method'; text: string }
  | { type: 'confirm'; reply: Reply }
  | { type: 'calculation'; text: string }
  | { type: 'coach_reply'; text: string }
  | { type: 'coach_question'; question: string }
  | { type: 'show_rule'; note?: string }
  | { type: 'next' }
  | { type: 'practice'; key: string }
  | { type: 'matched'; method: string; label: MatchLabel }
  | { type: 'idea'; formula: string }
  | { type: 'idea_reply'; reply: Reply }

export const MAX_TEXT_LENGTH = 300
export const MAX_COACH_TURNS = 3

/** A fresh start. Doing a topic again remembers only which practice questions have come up. */
export function start(topicId: TopicId, before?: FlowState): FlowState {
  const fresh: FlowState = {
    topicId,
    stage: 'first',
    answers: {},
    method: '',
    calculation: '',
    coach: [],
    ruleShown: false,
  }
  const seen = before ? seenPractice(before) : []
  return seen.length > 0 ? { ...fresh, seen } : fresh
}

function seenPractice(state: FlowState): string[] {
  return [...(state.seen ?? []), ...(state.practice ?? []).map((p) => p.key)]
}

/** Picks a practice question this student has not seen, or null once they have seen them all. */
export function nextPractice(state: FlowState, random: () => number = Math.random): string | null {
  const seen = new Set(seenPractice(state))
  const left = TOPICS[state.topicId].practiceKeys().filter((key) => !seen.has(key))
  return left[Math.floor(random() * left.length)] ?? null
}

/** The question on screen, or null on screens that ask something else. */
export function currentQuestion(state: FlowState): Question | null {
  const { questions, practice } = TOPICS[state.topicId]
  switch (state.stage) {
    case 'first_retry':
      return questions.first
    case 'first':
    case 'twin':
    case 'backup':
    case 'final':
      return questions[state.stage]
    case 'practice':
      return practice(state.practice?.at(-1)?.key ?? '')
    default:
      return null
  }
}

export function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_LENGTH)
}

const VAGUE =
  /^(i )?(just )?(really )?(don'?t know|dont know|do not know|dunno|idk|not sure|no idea|guess(ed|ing)?|knew( it)?|know( it)?|maths?|did (it|the maths?)|did it in my head|in my head|worked it out|work(ed)? it out|calculat(ed|or|ion)( it)?|used (a |my )?calculator|solved it|thought( about it)?|yes|no|ok(ay)?|nothing|easy|it was easy)$/

/** Blank or too vague to tell us anything. Decides only whether to ask once more. */
export function isVague(text: string): boolean {
  const t = cleanText(text)
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?,]+/g, '')
    .trim()
  if (t === '' || VAGUE.test(t)) return true
  return !/\d/.test(t) && t.split(' ').length < 2
}

const STUCK =
  /^(i'?m |im |i am )?(so |really |still )?(stuck|lost|confused|idk|dunno|no idea|not sure|(i )?(don'?t|dont|do not) (know|get it|understand)( it| this| why)?|help( me)?|\?+)$/

export function isStuck(text: string): boolean {
  const t = cleanText(text)
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!,]+/g, '')
    .trim()
  return t === '' || STUCK.test(t)
}

/** True once the student has been shown how the first question works, rather than getting it themselves. */
export function missedFirst(state: FlowState): boolean {
  return state.answers.first !== undefined && state.answers.first.outcome !== 'correct'
}

function breakScreen(state: FlowState, brokeOn: 'twin' | 'backup'): FlowState {
  const question = TOPICS[state.topicId].questions[brokeOn].whyQuestion
  return { ...state, stage: 'broke', brokeOn, ruleShown: false, coach: [{ question, byAi: false }] }
}

function answer(state: FlowState, value: number): FlowState {
  const question = currentQuestion(state)
  if (!question) return state
  const outcome = classify(question, value)
  if (question.id === 'practice') {
    const practice = [...(state.practice ?? []).slice(0, -1), { key: question.identity, given: { value, outcome } }]
    return { ...state, stage: 'practice_done', practice }
  }
  const next = { ...state, answers: { ...state.answers, [question.id]: { value, outcome } } }
  switch (question.id) {
    case 'first':
      if (outcome === 'correct') return { ...next, stage: 'method', firstTry: state.answers.first }
      // One more try before the explanation. Either way, the twin comes later.
      if (state.stage === 'first') return { ...next, stage: 'first_retry' }
      return { ...next, stage: 'first_wrong', firstTry: state.answers.first }
    case 'twin':
      if (outcome === 'correct') return { ...next, stage: 'held' }
      if (outcome === 'wrong_rule') return { ...next, stage: 'confirm' }
      return { ...next, stage: missedFirst(state) ? 'twin_steps' : 'backup' }
    case 'backup':
      // They have just worked through the twin, so go on to the final question, with steps first if they help.
      if (missedFirst(state) && state.answers.twin?.outcome === 'other') {
        return { ...next, stage: outcome === 'correct' ? 'final' : 'explain' }
      }
      return outcome === 'wrong_rule' ? breakScreen(next, 'backup') : { ...next, stage: 'explain' }
    case 'final':
      return { ...next, stage: 'summary' }
  }
}

/** An idea is kept only if it gives both of this student's answers, whoever proposed it. */
function isPossible(state: FlowState, text: string): boolean {
  const { first, twin } = state.answers
  if (first?.outcome !== 'correct' || twin?.outcome !== 'other' || state.idea) return false
  const topic = TOPICS[state.topicId]
  const formula = parseFormula(text, Object.keys(topic.names))
  return formula !== null && explains(formula, evidenceFor(topic, first.value, twin.value))
}

/** Events that do not fit the current stage are ignored, so late or repeated ones are harmless. */
export function reduce(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    case 'answer':
      return answer(state, event.value)

    case 'show_how':
      return state.stage === 'first_retry' ? { ...state, stage: 'first_wrong' } : state

    case 'method': {
      const text = cleanText(event.text)
      if (state.stage === 'method') {
        return { ...state, method: text, stage: isVague(text) ? 'probe' : 'twin' }
      }
      // The follow-up is offered once. Whatever comes back, move on.
      if (state.stage === 'probe') return { ...state, method: text || state.method, stage: 'twin' }
      return state
    }

    case 'confirm':
      if (state.stage !== 'confirm') return state
      return event.reply === 'yes'
        ? breakScreen({ ...state, confirmed: 'yes' }, 'twin')
        : { ...state, confirmed: event.reply, stage: 'calculation' }

    case 'calculation':
      if (state.stage !== 'calculation') return state
      return { ...state, calculation: cleanText(event.text), stage: 'backup' }

    case 'coach_reply': {
      const last = state.coach.at(-1)
      if (state.stage !== 'broke' || state.ruleShown || !last || last.reply !== undefined) return state
      return { ...state, coach: [...state.coach.slice(0, -1), { ...last, reply: cleanText(event.text) }] }
    }

    case 'coach_question':
      if (state.stage !== 'broke' || state.ruleShown || state.coach.at(-1)?.reply === undefined) return state
      if (state.coach.length >= MAX_COACH_TURNS) return { ...state, ruleShown: true }
      return { ...state, coach: [...state.coach, { question: event.question, byAi: true }] }

    case 'show_rule':
      if (state.stage !== 'broke' || state.ruleShown) return state
      return { ...state, ruleShown: true, coachNote: event.note }

    case 'next':
      if (state.stage === 'first_wrong') return { ...state, stage: 'twin' }
      if (state.stage === 'twin_steps') return { ...state, stage: 'backup' }
      if (state.stage === 'held' || state.stage === 'explain') return { ...state, stage: 'final' }
      if (state.stage === 'broke' && state.ruleShown) return { ...state, stage: 'final' }
      if (state.stage === 'practice_done') return { ...state, stage: 'summary' }
      // Stopping part way through a practice question. It was seen, but there is no answer to report.
      if (state.stage === 'practice') {
        const practice = (state.practice ?? []).filter((p) => p.given)
        return {
          ...state,
          stage: 'summary',
          practice,
          seen: seenPractice({ ...state, practice: state.practice?.slice(-1) }),
        }
      }
      return state

    case 'practice':
      if (state.stage !== 'summary' && state.stage !== 'practice_done') return state
      if (seenPractice(state).includes(event.key) || !TOPICS[state.topicId].practice(event.key)) return state
      return { ...state, stage: 'practice', practice: [...(state.practice ?? []), { key: event.key }] }

    case 'matched':
      // Ignore a late reply about words from an earlier attempt.
      return state.method === event.method ? { ...state, match: event.label } : state

    case 'idea':
      return isPossible(state, event.formula) ? { ...state, idea: event.formula } : state

    case 'idea_reply':
      return state.idea ? { ...state, ideaReply: event.reply } : state
  }
}

/** Where the student is on the four-mark ruler at the top of the screen. */
export function progress(stage: Stage): 0 | 1 | 2 | 3 {
  switch (stage) {
    case 'first':
    case 'first_retry':
      return 0
    case 'first_wrong':
    case 'method':
    case 'probe':
      return 1
    case 'final':
    case 'summary':
    case 'practice':
    case 'practice_done':
      return 3
    default:
      return 2
  }
}

export type Result = 'held' | 'broke' | 'unknown'

export function resultOf(state: FlowState): Result {
  if (state.answers.twin?.outcome === 'correct') return 'held'
  return state.brokeOn ? 'broke' : 'unknown'
}
