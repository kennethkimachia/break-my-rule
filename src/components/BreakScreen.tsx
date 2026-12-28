import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useEffect, useRef } from 'react'
import { isStuck, type FlowEvent, type FlowState } from '../../shared/flow'
import { TOPICS, show } from '../../shared/topics'
import { BrokenRuler, WorkedAndBroke } from './BrokenRuler'
import { Explanation } from './Explanation'
import { ScreenTitle, TextForm } from './ui'

export function BreakScreen({ state, send }: { state: FlowState; send: (event: FlowEvent) => void }) {
  const topic = TOPICS[state.topicId]
  const { first } = topic.questions
  const broke = topic.questions[state.brokeOn ?? 'twin']
  const unit = topic.suffix
  const waiting = state.coach.at(-1)?.reply === undefined

  // The reply box disappears when the rule is shown, so move focus to the reason.
  const reason = useRef<HTMLDivElement>(null)
  const wasShown = useRef(state.ruleShown)
  useEffect(() => {
    if (state.ruleShown && !wasShown.current) reason.current?.focus({ preventScroll: true })
    wasShown.current = state.ruleShown
  }, [state.ruleShown])

  const reply = (text: string) => {
    if (isStuck(text)) return send({ type: 'show_rule' })
    send({ type: 'coach_reply', text })
    send({ type: 'show_rule' })
  }

  return (
    <div className="space-y-6">
      <ScreenTitle>This rule broke here</ScreenTitle>
      <BrokenRuler label={state.method ? 'Your method, in your words' : 'The rule your answer matches'}>
        {state.method ? `“${state.method}”` : topic.wrongRule}
      </BrokenRuler>
      <WorkedAndBroke
        worked={{
          title: 'It worked here',
          question: first.short,
          lines: [
            ['Your answer', show(state.answers.first?.value ?? first.wrong) + unit],
            ['Correct answer', show(first.correct) + unit],
          ],
        }}
        broke={{
          title: 'It broke here',
          question: broke.short,
          lines: [
            ['Your answer', show(broke.wrong) + unit],
            ['Correct answer', show(broke.correct) + unit],
          ],
        }}
      />

      <Card aria-live="polite">
        <CardContent className="space-y-4">
          <h2 className="text-2xl font-extrabold">Why did it break?</h2>
          {state.coach.map((turn, i) => (
            <div key={i} className="space-y-3">
              {(turn.reply !== undefined || state.ruleShown) && <p>{turn.question}</p>}
              {turn.reply && (
                <p className="border-l-4 border-ruler pl-3 break-words">
                  <span className="block text-base text-soft">You said</span>
                  {turn.reply}
                </p>
              )}
            </div>
          ))}
          {!state.ruleShown && waiting && (
            <TextForm
              key={state.coach.length}
              label={state.coach.at(-1)?.question}
              submit="Send"
              onSubmit={reply}
              skip="Show me why"
              onSkip={() => send({ type: 'show_rule' })}
            />
          )}
          {state.ruleShown && (
            <div ref={reason} tabIndex={-1} className="space-y-3 border-t border-line pt-4 outline-none">
              <p>
                <strong>Why it worked the first time.</strong> {first.why}
              </p>
              <p>
                <strong>Why it broke.</strong> {broke.why}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {state.ruleShown && (
        <>
          <Explanation topic={topic} question={broke} title="A rule that holds" />
          <Button className="w-full sm:w-auto" onClick={() => send({ type: 'next' })}>
            Try it on one last question
          </Button>
        </>
      )}
    </div>
  )
}
