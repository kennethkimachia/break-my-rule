import type { FlowState } from '../shared/flow'
import { TOPICS, show } from '../shared/topics'

/**
 * The only place the explanation matcher is used. It picks between sentences
 * written here. The result and the next step are already decided by code.
 */

/** Leads into "Is that what you did?" after an answer that matches the wrong rule. */
export function confirmLead(state: FlowState): string {
  if (!state.method) return ''
  switch (state.match) {
    case 'wrong_rule':
      return `That would fit with what you wrote: “${state.method}”.`
    case 'correct_rule':
    case 'other':
      return `What you wrote sounds a bit different: “${state.method}”. You may have changed something this time.`
    default:
      return ''
  }
}

/** Shown under "Your method held up". */
export function heldNote(state: FlowState): string {
  const topic = TOPICS[state.topicId]
  const shortcut = `if you ${topic.wrongDo}, you get ${show(topic.questions.twin.wrong)}${topic.suffix} here`
  return state.match === 'wrong_rule'
    ? `This twin was built to catch a common shortcut: ${shortcut}. What you wrote sounds close to that, but your answer shows you did something more this time.`
    : `This twin was built to catch a common shortcut: ${shortcut}.`
}
