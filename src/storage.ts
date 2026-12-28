import { reduce, resultOf, start, type FlowState, type Result, type Stage } from '../shared/flow'
import { TOPICS, TOPIC_IDS, type QuestionId, type TopicId } from '../shared/topics'

/** Everything a student does stays in this browser, under one key. */
const KEY = 'break-my-rule:v1'

export interface Finished {
  result: Result
  finalCorrect: boolean
}

export interface Progress {
  sessions: Partial<Record<TopicId, FlowState>>
  finished: Partial<Record<TopicId, Finished>>
}

const empty = (): Progress => ({ sessions: {}, finished: {} })

/** The answers each screen needs. A stage that is not listed is from another version, so it is dropped. */
const NEEDS: Record<Stage, QuestionId[]> = {
  first: [],
  first_retry: ['first'],
  first_wrong: ['first'],
  method: ['first'],
  probe: ['first'],
  twin: ['first'],
  held: ['first', 'twin'],
  confirm: ['first', 'twin'],
  calculation: ['first', 'twin'],
  twin_steps: ['first', 'twin'],
  backup: ['first', 'twin'],
  broke: ['first', 'twin'],
  explain: ['first', 'twin', 'backup'],
  final: ['first', 'twin'],
  summary: ['first', 'twin', 'final'],
  practice: ['first', 'twin', 'final'],
  practice_done: ['first', 'twin', 'final'],
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const isAnswer = (value: unknown) =>
  isObject(value) &&
  typeof value.value === 'number' &&
  typeof value.outcome === 'string' &&
  ['correct', 'wrong_rule', 'other'].includes(value.outcome)

const isTurn = (value: unknown) =>
  isObject(value) &&
  typeof value.question === 'string' &&
  (value.reply === undefined || typeof value.reply === 'string')

/** Checks that a saved session, perhaps from an older version, can be shown by this one. */
function isUsable(value: unknown, id: TopicId): value is FlowState {
  if (!isObject(value) || value.topicId !== id || !isObject(value.answers)) return false
  if (typeof value.stage !== 'string' || !Object.hasOwn(NEEDS, value.stage)) return false
  if (typeof value.method !== 'string' || typeof value.calculation !== 'string') return false
  if (!Array.isArray(value.coach) || !value.coach.every(isTurn)) return false
  if (value.stage === 'broke' && (value.coach.length === 0 || !value.brokeOn)) return false
  if (value.firstTry !== undefined && !isAnswer(value.firstTry)) return false
  const answers = value.answers
  return Object.values(answers).every(isAnswer) && NEEDS[value.stage as Stage].every((q) => answers[q] !== undefined)
}

/** Practice is optional, so if a saved question no longer exists, keep the rest and go back to the summary. */
function repairPractice(session: FlowState): FlowState {
  const { practice, seen, ...rest } = session as FlowState & { practice?: unknown; seen?: unknown }
  const isKey = (key: unknown) => typeof key === 'string' && TOPICS[session.topicId].practice(key) !== null
  const last = Array.isArray(practice) ? practice.length - 1 : -1
  const isEntry = (entry: unknown, i: number) =>
    isObject(entry) &&
    isKey(entry.key) &&
    (entry.given === undefined ? session.stage === 'practice' && i === last : isAnswer(entry.given))

  const during = session.stage === 'practice' || session.stage === 'practice_done'
  const practiceOk = practice === undefined ? !during : Array.isArray(practice) && practice.every(isEntry)
  const waiting = Array.isArray(practice) && isObject(practice[last]) && practice[last].given === undefined
  const placeOk = !during || (last >= 0 && waiting === (session.stage === 'practice'))
  const seenOk = seen === undefined || (Array.isArray(seen) && seen.every((key) => typeof key === 'string'))
  if (practiceOk && placeOk && seenOk) return session
  return { ...rest, ...(seenOk && seen ? { seen } : {}), stage: during ? 'summary' : session.stage } as FlowState
}

export function load(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Progress> | null
    const progress = empty()
    for (const id of TOPIC_IDS) {
      const session: unknown = saved?.sessions?.[id]
      if (isUsable(session, id)) progress.sessions[id] = repairPractice(session)
      const done = saved?.finished?.[id]
      if (done && ['held', 'broke', 'unknown'].includes(done.result)) progress.finished[id] = done
    }
    return progress
  } catch {
    return empty()
  }
}

export function save(progress: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress))
  } catch {
    // Private windows and full storage: the app still works, it just forgets.
  }
}

export function clear(): Progress {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was stored.
  }
  return empty()
}

export type ProgressEvent =
  | { type: 'open'; topicId: TopicId }
  | { type: 'restart'; topicId: TopicId }
  | { type: 'flow'; topicId: TopicId; event: Parameters<typeof reduce>[1] }
  | { type: 'clear' }

export const isOver = (s: FlowState) => s.stage === 'summary'

export function progressReducer(progress: Progress, action: ProgressEvent): Progress {
  if (action.type === 'clear') return clear()
  const { topicId } = action
  const session = progress.sessions[topicId]
  if (action.type === 'restart' || (action.type === 'open' && (!session || isOver(session)))) {
    return { ...progress, sessions: { ...progress.sessions, [topicId]: start(topicId, session) } }
  }
  if (action.type === 'open') return progress

  const next = reduce(session ?? start(topicId), action.event)
  if (next === session) return progress
  const finished =
    next.stage === 'summary'
      ? {
          ...progress.finished,
          [topicId]: { result: resultOf(next), finalCorrect: next.answers.final?.outcome === 'correct' },
        }
      : progress.finished
  return { sessions: { ...progress.sessions, [topicId]: next }, finished }
}
