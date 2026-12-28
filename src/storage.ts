import { reduce, resultOf, start, type FlowState, type Result } from '../shared/flow'
import { TOPIC_IDS, isTopicId, type TopicId } from '../shared/topics'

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

/** Checks that a saved session can still be used by this version of the app. */
function isUsable(value: unknown, id: TopicId): value is FlowState {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<FlowState>
  if (s.topicId !== id || !isTopicId(s.topicId) || typeof s.stage !== 'string') return false
  if (typeof s.answers !== 'object' || s.answers === null) return false
  if (typeof s.method !== 'string' || typeof s.calculation !== 'string' || !Array.isArray(s.coach)) return false
  const needsAnswer = s.stage !== 'first'
  return !needsAnswer || typeof s.answers.first?.value === 'number'
}

export function load(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Progress> | null
    const progress = empty()
    for (const id of TOPIC_IDS) {
      const session: unknown = saved?.sessions?.[id]
      if (isUsable(session, id)) progress.sessions[id] = session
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

export const isOver = (s: FlowState) => s.stage === 'summary' || s.stage === 'first_wrong'

export function progressReducer(progress: Progress, action: ProgressEvent): Progress {
  if (action.type === 'clear') return clear()
  const { topicId } = action
  const session = progress.sessions[topicId]
  if (action.type === 'restart' || (action.type === 'open' && (!session || isOver(session)))) {
    return { ...progress, sessions: { ...progress.sessions, [topicId]: start(topicId) } }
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
