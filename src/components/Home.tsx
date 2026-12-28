import type { TopicId } from '../../shared/topics'
import type { Progress } from '../storage'
import { BrokenRuler, WorkedAndBroke } from './BrokenRuler'
import { TopicList } from './TopicList'

export function Home({ progress, open }: { progress: Progress; open: (id: TopicId) => void }) {
  return (
    <>
      <h1 className="max-w-xl text-4xl leading-[1.1] font-extrabold sm:text-5xl">
        You got it right. Would your rule survive?
      </h1>
      <p className="mt-4 max-w-xl text-xl">
        A wrong rule can give a right answer. Solve one question, then try its twin and see if your method still works.
      </p>

      <h2 id="topics" className="mt-8 mb-3 text-2xl font-extrabold">
        Pick a topic
      </h2>
      <TopicList open={open} progress={progress} />

      <section className="mt-12 max-w-2xl">
        <h2 className="mb-4 text-2xl font-extrabold">How a rule breaks</h2>
        <BrokenRuler label="Somebody’s rule">
          “Adding a number to itself is the same as multiplying it by itself.”
        </BrokenRuler>
        <WorkedAndBroke
          worked={{
            title: 'Works for 2',
            question: 'Try it with 2',
            lines: [
              ['2 + 2', '4'],
              ['2 × 2', '4'],
            ],
          }}
          broke={{
            title: 'Breaks for 3',
            question: 'Try it with 3',
            lines: [
              ['3 + 3', '6'],
              ['3 × 3', '9'],
            ],
          }}
        />
      </section>
    </>
  )
}
