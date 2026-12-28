import { currentQuestion, nextPractice, reduce, start, type FlowEvent, type FlowState } from '../shared/flow'
import { TOPICS, type TopicId } from '../shared/topics'

/** Everything a student could do on a screen, with one correct, one wrong-rule and one other answer. */
export function choices(state: FlowState): FlowEvent[] {
  const question = currentQuestion(state)
  if (question) {
    const answers = [question.correct, question.wrong, 98765].map((value): FlowEvent => ({ type: 'answer', value }))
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
    case 'summary':
    case 'practice_done': {
      const key = nextPractice(state, () => 0)
      const onward: FlowEvent[] = key === null ? [] : [{ type: 'practice', key }]
      return state.stage === 'summary' ? onward : [...onward, { type: 'next' }]
    }
    default:
      return [{ type: 'next' }]
  }
}

export interface Step {
  from: FlowState
  event: FlowEvent
  to: FlowState
}

/**
 * Every step a student can take in a topic, found by trying every choice on every screen.
 * Stops at the summary, because practice can go on for a long time. See `practiceSteps`.
 */
export function everyStep(topicId: TopicId, from: FlowState = start(topicId)): Step[] {
  const seen = new Set<string>([JSON.stringify(from)])
  const queue = [from]
  const steps: Step[] = []
  for (let state = queue.shift(); state; state = queue.shift()) {
    for (const event of choices(state)) {
      if (event.type === 'practice') continue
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

/** From a summary: practice that is missed, trapped, right, and abandoned part way. */
export function practiceSteps(topicId: TopicId, summary: FlowState): Step[] {
  const steps: Step[] = []
  const take = (from: FlowState, event: FlowEvent) => {
    const to = reduce(from, event)
    steps.push({ from, event, to })
    return to
  }
  const begin = (from: FlowState) => take(from, { type: 'practice', key: nextPractice(from, () => 0.4)! })
  let state = summary
  for (const pick of [() => 98765, wrongOf, correctOf]) {
    state = begin(state)
    state = take(state, { type: 'answer', value: pick(state) })
    // Finishing here is also possible.
    take(state, { type: 'next' })
  }
  state = take(begin(state), { type: 'next' })
  return steps

  function wrongOf(s: FlowState) {
    return TOPICS[topicId].practice(s.practice!.at(-1)!.key)!.wrong
  }
  function correctOf(s: FlowState) {
    return TOPICS[topicId].practice(s.practice!.at(-1)!.key)!.correct
  }
}
