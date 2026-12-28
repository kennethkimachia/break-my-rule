import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { parseFormula, write } from '../../shared/formula'
import type { FlowEvent, FlowState, Reply } from '../../shared/flow'
import { TOPICS, show } from '../../shared/topics'

const REPLIES: [Reply, string][] = [
  ['yes', 'Yes'],
  ['no', 'No'],
  ['unsure', 'Not sure'],
]

/** A formula AI suggested and code checked. Offered as a possibility, never as a verdict. */
export function Idea({ state, send }: { state: FlowState; send: (event: FlowEvent) => void }) {
  const topic = TOPICS[state.topicId]
  const { first, twin } = topic.questions
  const formula = state.idea ? parseFormula(state.idea, Object.keys(topic.names)) : null
  if (!formula) return null

  const rows = [
    { question: first, answer: state.answers.first?.value ?? 0 },
    { question: twin, answer: state.answers.twin?.value ?? 0 },
  ]
  return (
    <Card>
      <CardContent className="space-y-4">
        <h2 className="text-2xl font-extrabold">Could this be what you did?</h2>
        <p className="border-l-4 border-ruler pl-3 text-xl font-bold break-words">
          {write(formula, (name) => topic.names[name] ?? name, ' to the power of ')}
        </p>
        <ul className="space-y-2">
          {rows.map(({ question, answer }) => (
            <li key={question.id}>
              <span className="block text-base text-soft">{question.short}</span>
              {write(formula, (name) => show(question.named[name] ?? 0))} gives{' '}
              <strong>{show(answer) + topic.suffix}</strong>, which was your answer.
            </li>
          ))}
        </ul>
        {state.ideaReply ? (
          <p role="status" className="font-bold">
            {state.ideaReply === 'yes'
              ? `Then that rule worked on the first question and broke on the twin, where the correct answer is ${show(twin.correct)}${topic.suffix}.`
              : 'Thanks. It was only a guess.'}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {REPLIES.map(([reply, label]) => (
              <Button
                key={reply}
                variant="outline"
                className="min-w-20"
                onClick={() => send({ type: 'idea_reply', reply })}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
        <p className="text-base text-muted-foreground">
          AI suggested this rule. Code checked that it gives both of your answers.
        </p>
      </CardContent>
    </Card>
  )
}
