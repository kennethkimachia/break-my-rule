import { currentQuestion, reduce, start, type FlowEvent, type FlowState } from '../shared/flow'
import type { TopicId } from '../shared/topics'

/** Everything a student could do on a screen, with one correct, one wrong-rule and one other answer. */
export function choices(state: FlowState): FlowEvent[] {
  const question = currentQuestion(state)
  if (question) {
    const answers = [question.correct, question.wrong, 987].map((value): FlowEvent => ({ type: 'answer', value }))
    return state.stage === 'first_retry' ? [...answers, { type: 'show_how' }] : answers
  }
  switch (state.stage) {
    case 'method':
    case 'probe':
      return ['', 'idk', 'added and halved it'].map((text) => ({ type: 'method', text }))
    case 'confirm':
      return (['yes', 'no', 'unsure'] as const).map((reply) => ({ type: 'confirm', reply }))
    case 'calculation':
      return ['', '60 + 80'].map((text) => ({ type: 'calculation', text }))
    case 'broke':
      if (state.ruleShown) return [{ type: 'next' }]
      return state.coach.at(-1)?.reply === undefined
        ? [{ type: 'coach_reply', text: 'the sizes' }, { type: 'show_rule' }]
        : [
            { type: 'coach_question', question: 'And then?' },
            { type: 'show_rule', note: 'The sizes matter.' },
          ]
    default:
      return [{ type: 'next' }]
  }
}

export interface Step {
  from: FlowState
  event: FlowEvent
  to: FlowState
}

/** Every step a student can take in a topic, found by trying every choice on every screen. */
export function everyStep(topicId: TopicId, from: FlowState = start(topicId)): Step[] {
  const seen = new Set<string>([JSON.stringify(from)])
  const queue = [from]
  const steps: Step[] = []
  for (let state = queue.shift(); state; state = queue.shift()) {
    for (const event of choices(state)) {
      const to = reduce(state, event)
      if (to === state) continue
      steps.push({ from: state, event, to })
      const key = JSON.stringify(to)
      if (!seen.has(key)) {
        seen.add(key)
        queue.push(to)
      }
    }
  }
  return steps
}
