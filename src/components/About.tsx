import { Button } from '@/components/ui/button'
import { useState } from 'react'
import { ScreenTitle } from './ui'

export function About({ onClear }: { onClear: () => void }) {
  const [cleared, setCleared] = useState(false)
  return (
    <div className="max-w-2xl space-y-8">
      <ScreenTitle>About Break My Rule</ScreenTitle>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">The problem</h2>
        <p>
          A right answer can hide a wrong rule. If two classes are the same size, averaging their averages works. If
          they are not, it doesn’t. A student who only ever sees the first kind of question has no reason to doubt the
          rule.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">How it works</h2>
        <p>
          You answer a question where a common wrong rule happens to work. Then you get its twin, where that rule fails.
          If your rule breaks, you see your own words beside the result, work out why, and try once more.
        </p>
        <p>
          No wrong answer ends a topic. You always get worked steps or another question, and you can keep practising
          with new numbers at the end.
        </p>
        <p>Every answer is checked by ordinary code that works out both the correct rule and the wrong one.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Its limits</h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>There are six topics, and each one looks for one common wrong rule.</li>
          <li>It can only see your answers and what you type. It can’t tell for certain how you were thinking.</li>
          <li>Three or four questions are a check on a method, not a test of what you know.</li>
          <li>It is in English only.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Where AI is used</h2>
        <p>
          AI proposes, code checks. AI never marks an answer or decides whether your method worked. It does three small
          jobs:
        </p>
        <ul className="list-disc space-y-2 pl-6">
          <li>When a rule breaks, it can ask one or two short follow-up questions about why.</li>
          <li>It reads your one-line method to choose the wording of a follow-up.</li>
          <li>
            If your answers fit no rule we know, it suggests a formula. You only see it if code finds that it gives both
            of your answers.
          </li>
        </ul>
        <p>If AI is slow or unavailable, you get a written explanation instead. AI can still word things badly.</p>
        <p>AI tools are used to help work out which rule a student may have used.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Your data</h2>
        <p>There are no accounts. Your progress is saved only in this browser, and you can clear it here.</p>
        <p>
          For the AI jobs above, your method, your replies and sometimes your answers are sent to OpenAI. This app does
          not store or log them. To share out a daily limit on AI fairly, it keeps a scrambled form of your network
          address with a count, and wipes both at midnight UTC. Please don’t type your name or personal details.
        </p>
        <Button
          variant="outline"
          onClick={() => {
            onClear()
            setCleared(true)
          }}
        >
          Clear my progress
        </Button>
        <p role="status" className="font-bold text-held">
          {cleared && 'Your progress is cleared.'}
        </p>
      </section>
    </div>
  )
}
