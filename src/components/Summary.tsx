import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { nextPractice, type FlowEvent, type FlowState, type GivenAnswer } from '../../shared/flow'
import { headline, story } from '../../shared/story'
import { QUESTION_IDS, TOPICS, show, type Question, type Topic, type TopicId } from '../../shared/topics'
import { Explanation } from './Explanation'
import { TopicList } from './TopicList'
import { ScreenTitle, Verdict } from './ui'

const NAMES = { first: 'First question', twin: 'Twin', backup: 'Second twin', final: 'Final question' }

/** Offers a question the student has not seen, or says so when there are none left. */
export function PracticeButton({
  state,
  send,
  quiet = false,
}: {
  state: FlowState
  send: (event: FlowEvent) => void
  quiet?: boolean
}) {
  if (nextPractice(state) === null) return <p>You have seen every practice question for this topic.</p>
  const go = () => {
    const key = nextPractice(state)
    if (key !== null) send({ type: 'practice', key })
  }
  return (
    <Button variant={quiet ? 'outline' : 'default'} onClick={go}>
      Try another one
    </Button>
  )
}

interface RowProps {
  name: string
  topic: Topic
  question: Question
  given: GivenAnswer
  children?: ReactNode
}

function Row({ name, topic, question, given, children }: RowProps) {
  const right = given.outcome === 'correct'
  return (
    <li className="py-3">
      <p className="text-base text-soft">
        {name}: {question.short}
      </p>
      {children}
      <Verdict good={right}>
        {right
          ? `You got ${show(given.value)}${topic.suffix}, and that is correct.`
          : `You got ${show(given.value)}${topic.suffix}. The correct answer is ${show(question.correct)}${topic.suffix}.`}
      </Verdict>
      {given.outcome === 'wrong_rule' && (
        <p className="text-base">Your answer is what you get if you {topic.wrongDo}.</p>
      )}
    </li>
  )
}

export function Summary({
  state,
  send,
  open,
  restart,
}: {
  state: FlowState
  send: (event: FlowEvent) => void
  open: (id: TopicId) => void
  restart: () => void
}) {
  const topic = TOPICS[state.topicId]
  const final = state.answers.final
  // A wrong last answer gets its steps and a next question first. The recap can wait.
  const needsSteps = final?.outcome !== 'correct' && !state.practice?.length
  const practice = (state.practice ?? []).flatMap(({ key, given }) => {
    const question = topic.practice(key)
    return question && given ? [{ question, given }] : []
  })
  return (
    <div className="space-y-6">
      <ScreenTitle>{headline(state)}</ScreenTitle>

      {needsSteps && final && (
        <>
          <p>
            For “{topic.questions.final.short}”, you answered <strong>{show(final.value) + topic.suffix}</strong>. The
            correct answer is <strong>{show(topic.questions.final.correct) + topic.suffix}</strong>.
            {final.outcome === 'wrong_rule' && <> Your answer is what you get if you {topic.wrongDo}.</>}
          </p>
          <Explanation topic={topic} question={topic.questions.final} title="How the last one works" />
          <PracticeButton state={state} send={send} />
        </>
      )}

      <Card>
        <CardContent>
          <h2 className="text-2xl font-extrabold">What happened</h2>
          <p className="mt-2">{story(state)}</p>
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
              return (
                given && (
                  <Row key={id} name={NAMES[id]} topic={topic} question={topic.questions[id]} given={given}>
                    {id === 'first' && state.firstTry && (
                      <p>Your first try was {show(state.firstTry.value) + topic.suffix}.</p>
                    )}
                  </Row>
                )
              )
            })}
            {practice.map(({ question, given }) => (
              <Row key={question.identity} name="Practice" topic={topic} question={question} given={given} />
            ))}
          </ol>
        </CardContent>
      </Card>

      {!needsSteps && (
        <>
          <p className="text-xl">
            <strong>Worth keeping:</strong> {topic.correctRule}
          </p>
          <section>
            <h2 className="mb-2 text-2xl font-extrabold">Want more practice?</h2>
            <p className="mb-3">It is optional, and the numbers are new each time.</p>
            <PracticeButton state={state} send={send} quiet />
          </section>
        </>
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
