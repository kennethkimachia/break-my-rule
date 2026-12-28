import { Card, CardContent } from '@/components/ui/card'
import type { Question, Topic } from '../../shared/topics'
import { Picture } from './Picture'
import { Maths } from './ui'

/** The written explanation. Always available, with or without AI. */
export function Explanation({ topic, question, title }: { topic: Topic; question: Question; title: string }) {
  return (
    <Card>
      <CardContent className="space-y-5">
        <div>
          <h2 className="text-2xl font-extrabold">{title}</h2>
          <p className="mt-2">{topic.correctRule}</p>
        </div>
        {question.picture && <Picture picture={question.picture} />}
        <ol className="list-decimal space-y-2 pl-6">
          {question.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Maths tex={question.stepsTex} />
        {question.note && <p className="border-l-4 border-ruler pl-3 font-bold">{question.note}</p>}
      </CardContent>
    </Card>
  )
}
