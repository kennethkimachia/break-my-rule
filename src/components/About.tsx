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
        <h2 className="text-2xl font-extrabold">AI tools</h2>
        <p>AI tools were used to help build this app.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold">Your data</h2>
        <p>There are no accounts. Your progress is saved only in this browser, and you can clear it here.</p>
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
