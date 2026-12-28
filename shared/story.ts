import { missedFirst, resultOf, type FlowState } from './flow'

/** What happened, said plainly. Never calls it a failure and never claims mastery. */
export function headline(state: FlowState): string {
  const finalCorrect = state.answers.final?.outcome === 'correct'
  const smooth = !missedFirst(state) && !state.firstTry
  switch (resultOf(state)) {
    case 'held':
      if (!finalCorrect) return 'Your method held up once, but not on the last one'
      return smooth ? 'Your method held up every time' : 'Your method held up on new numbers'
    case 'broke':
      return finalCorrect
        ? 'One rule broke. The new one held up.'
        : 'The rule broke, and the last question needs another look'
    case 'unknown':
      return finalCorrect ? 'You finished with a method that held up' : 'The last question needs another look'
  }
}

export function story(state: FlowState): string {
  const finalCorrect = state.answers.final?.outcome === 'correct'
  const missed = missedFirst(state)
  const opening = missed
    ? 'You missed the first one'
    : state.firstTry
      ? 'You got the first one on your second try'
      : 'You got the first one'

  switch (resultOf(state)) {
    case 'held':
      return finalCorrect
        ? `${opening}, then your method held up on two new questions.`
        : `${opening}. Your method held up on the next question, but not on the last one.`
    case 'broke':
      return `${opening}. ${missed ? 'A common rule' : 'Your first rule'} broke on new numbers, ${
        finalCorrect ? 'and the method you used next held up.' : 'and the last question needs another look.'
      }`
    case 'unknown':
      if (state.answers.backup?.outcome === 'correct') {
        return finalCorrect
          ? `${opening}. The next question didn’t work out, then you got the two after it.`
          : `${opening}. The next question didn’t work out, you got the one after it, and the last one needs another look.`
      }
      return finalCorrect
        ? `${opening}. The next two didn’t work out, then you got the last one.`
        : `${opening}. The questions after it didn’t work out this time. The steps below show how the last one works.`
  }
}
