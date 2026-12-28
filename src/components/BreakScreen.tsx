import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useEffect, useRef, useState } from 'react'
import {
  MAX_COACH_TURNS,
  cleanText,
  isStuck,
  isVague,
  missedFirst,
  type FlowEvent,
  type FlowState,
} from '../../shared/flow'
import { TOPICS, show } from '../../shared/topics'
import { askCoach } from '../api'
import { BrokenRuler, WorkedAndBroke } from './BrokenRuler'
import { Explanation } from './Explanation'
import { ScreenTitle, TextForm } from './ui'

export function BreakScreen({ state, send }: { state: FlowState; send: (event: FlowEvent) => void }) {
  const topic = TOPICS[state.topicId]
  const { first } = topic.questions
  const broke = topic.questions[state.brokeOn ?? 'twin']
  const unit = topic.suffix
  const missed = missedFirst(state)
  // After missing the first question, the only words a student has given are their calculation, if any.
  const calculation = missed && !isVague(state.calculation) ? state.calculation : ''
  const waiting = state.coach.at(-1)?.reply === undefined

  // The reply box disappears when the rule is shown, so move focus to the reason.
  const reason = useRef<HTMLDivElement>(null)
  const wasShown = useRef(state.ruleShown)
  useEffect(() => {
    if (state.ruleShown && !wasShown.current) reason.current?.focus({ preventScroll: true })
    wasShown.current = state.ruleShown
  }, [state.ruleShown])

  const [thinking, setThinking] = useState(false)
  const request = useRef<AbortController>(null)
  useEffect(() => () => request.current?.abort(), [])

  const showRule = () => {
    request.current?.abort()
    send({ type: 'show_rule' })
  }

  const reply = async (text: string) => {
    if (isStuck(text)) return showRule()
    send({ type: 'coach_reply', text })
    if (state.coach.length >= MAX_COACH_TURNS) return showRule()

    const turns = state.coach.map((turn, i) => ({
      question: turn.question,
      reply: i === state.coach.length - 1 ? cleanText(text) : (turn.reply ?? ''),
    }))
    const { signal } = (request.current = new AbortController())
    setThinking(true)
    const answer = await askCoach(
      { topicId: state.topicId, brokeOn: state.brokeOn ?? 'twin', missedFirst: missed, method: state.method, turns },
      signal,
    )
    if (signal.aborted) return
    setThinking(false)
    if (answer?.source === 'ai' && answer.move === 'ask') send({ type: 'coach_question', question: answer.message })
    else send({ type: 'show_rule', note: answer?.source === 'ai' ? answer.message : undefined })
  }

  return (
    <div className="space-y-6">
      <ScreenTitle>This rule broke here</ScreenTitle>
      {!missed && (
        <BrokenRuler label={state.method ? 'Your method, in your words' : 'The rule your answer matches'}>
          {state.method ? `“${state.method}”` : topic.wrongRule}
        </BrokenRuler>
      )}
      {missed && (
        <p className="text-xl">
          <strong>The rule:</strong> {topic.wrongDo}.
        </p>
      )}
      {calculation && <BrokenRuler label="Your calculation, in your words">“{calculation}”</BrokenRuler>}
      <WorkedAndBroke
        worked={{
          title: missed ? 'This rule would give the right answer here, but only by luck' : 'It worked here',
          question: first.short,
          lines: [
            [missed ? 'This rule gives' : 'Your answer', show(first.wrong) + unit],
            ['Correct answer', show(first.correct) + unit],
          ],
        }}
        broke={{
          title: missed ? 'It breaks here' : 'It broke here',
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
              onSkip={showRule}
              focus={state.coach.length > 1}
            />
          )}
          {!state.ruleShown && !waiting && (
            <>
              {thinking && <p className="font-bold">Thinking of a question…</p>}
              <Button variant="outline" onClick={showRule}>
                Show me why
              </Button>
            </>
          )}
          {state.coachNote && <p>{state.coachNote}</p>}
          {(state.coachNote || state.coach.some((turn) => turn.byAi)) && (
            <p className="text-base text-muted-foreground">
              AI wrote the follow-up {state.coachNote ? 'replies' : 'questions'}. Your answers were checked by code.
            </p>
          )}
          {state.ruleShown && (
            <div ref={reason} tabIndex={-1} className="space-y-3 border-t border-line pt-4 outline-none">
              <p>
                <strong>{missed ? 'Why it would work on the first one.' : 'Why it worked the first time.'}</strong>{' '}
                {first.why}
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
