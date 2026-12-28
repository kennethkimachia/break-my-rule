import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { resultOf, type FlowState } from '../../shared/flow'
import { QUESTION_IDS, TOPICS, show, type TopicId } from '../../shared/topics'
import { Explanation } from './Explanation'
import { TopicList } from './TopicList'
import { ScreenTitle, Verdict } from './ui'

const NAMES = { first: 'First question', twin: 'Twin', backup: 'Second twin', final: 'Final question' }

function headline(state: FlowState, finalCorrect: boolean): string {
  switch (resultOf(state)) {
    case 'held':
      return finalCorrect
        ? 'Your method held up every time'
        : 'Your method held up on the twin, but not on the last one'
    case 'broke':
      return finalCorrect
        ? 'One rule broke. The new one held up.'
        : 'The rule broke, and the last question needs another look'
    case 'unknown':
      return finalCorrect ? 'You finished with a method that held up' : 'The last question needs another look'
  }
}

export function Summary({
  state,
  open,
  restart,
}: {
  state: FlowState
  open: (id: TopicId) => void
  restart: () => void
}) {
  const topic = TOPICS[state.topicId]
  const final = state.answers.final
  const finalCorrect = final?.outcome === 'correct'
  return (
    <div className="space-y-6">
      <ScreenTitle>{headline(state, finalCorrect)}</ScreenTitle>

      <Card>
        <CardContent>
          <h2 className="text-2xl font-extrabold">What happened</h2>
          {state.method && (
            <p className="mt-2 break-words">
              At the start you wrote: <strong>“{state.method}”</strong>
            </p>
          )}
          {state.idea && state.ideaReply === 'yes' && (
            <p className="mt-2">On the twin, you said you may have used a rule that AI suggested and code checked.</p>
          )}
          <ol className="mt-3 divide-y divide-line">
            {QUESTION_IDS.map((id) => {
              const given = state.answers[id]
              if (!given) return null
              const question = topic.questions[id]
              const right = given.outcome === 'correct'
              return (
                <li key={id} className="py-3">
                  <p className="text-base text-soft">
                    {NAMES[id]}: {question.short}
                  </p>
                  <Verdict good={right}>
                    {right
                      ? `You got ${show(given.value)}${topic.suffix}, and that is correct.`
                      : `You got ${show(given.value)}${topic.suffix}. The correct answer is ${show(question.correct)}${topic.suffix}.`}
                  </Verdict>
                  {given.outcome === 'wrong_rule' && (
                    <p className="text-base">That is what you get if you {topic.wrongDo}.</p>
                  )}
                </li>
              )
            })}
          </ol>
        </CardContent>
      </Card>

      {finalCorrect ? (
        <p className="text-xl">
          <strong>Worth keeping:</strong> {topic.correctRule}
        </p>
      ) : (
        <Explanation topic={topic} question={topic.questions.final} title="How the last one works" />
      )}

      <Button variant="outline" onClick={restart}>
        Do this topic again
      </Button>

      <section>
        <h2 className="mb-3 text-2xl font-extrabold">Try another topic</h2>
        <TopicList open={open} except={state.topicId} />
      </section>
    </div>
  )
}
