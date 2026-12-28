import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TOPICS, TOPIC_IDS, type TopicId } from '../../shared/topics'
import { isOver, type Progress } from '../storage'

const RESULTS = { held: 'Your method held up', broke: 'You broke a rule here', unknown: 'You worked through this one' }

interface TopicListProps {
  open: (id: TopicId) => void
  progress?: Progress
  except?: TopicId
}

export function TopicList({ open, progress, except }: TopicListProps) {
  return (
    <Card className="py-0">
      <ul className="divide-y divide-line">
        {TOPIC_IDS.filter((id) => id !== except).map((id) => {
          const topic = TOPICS[id]
          const session = progress?.sessions[id]
          const finished = progress?.finished[id]
          const underway = session && !isOver(session) && session.stage !== 'first'
          const status = underway ? 'Carry on where you left off' : finished ? RESULTS[finished.result] : null
          return (
            <li key={id}>
              <Button
                variant="ghost"
                onClick={() => open(id)}
                className="grid h-auto w-full justify-stretch gap-x-4 gap-y-0 rounded-none px-4 py-3 text-left font-normal focus-visible:ring-offset-0 focus-visible:ring-inset sm:grid-cols-[8rem_1fr] sm:px-6"
              >
                <span className="text-base text-soft sm:pt-0.5">{topic.level}</span>
                <span>
                  <span className="block text-xl leading-snug font-extrabold underline decoration-ruler decoration-4 underline-offset-4">
                    {topic.title}
                  </span>
                  <span className="mt-1 block leading-snug">{topic.blurb}</span>
                  {status && <span className="mt-1 block text-base font-bold text-held">{status}</span>}
                </span>
              </Button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
