import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  cleanText,
  currentQuestion,
  isVague,
  progress,
  type FlowEvent,
  type FlowState,
  type Reply,
} from '../../shared/flow'
import { TOPICS, show, type Question, type Topic, type TopicId } from '../../shared/topics'
import { classify } from '../../shared/answers'
import { askInvestigator, askMatch } from '../api'
import { confirmLead, heldNote } from '../followups'
import { BreakScreen } from './BreakScreen'
import { Explanation } from './Explanation'
import { Idea } from './Idea'
import { ProgressRuler } from './ProgressRuler'
import { Summary } from './Summary'
import { TopicList } from './TopicList'
import { AnswerForm, Maths, ScreenTitle, TextForm } from './ui'

interface FlowProps {
  state: FlowState
  send: (event: FlowEvent) => void
  open: (id: TopicId) => void
  restart: () => void
}

export function Flow(props: FlowProps) {
  const { state } = props
  const topic = TOPICS[state.topicId]
  return (
    <>
      <p className="mb-2 text-base">
        <strong>{topic.title}</strong> <span className="text-soft">({topic.level})</span>
      </p>
      <ProgressRuler at={progress(state.stage)} done={state.stage === 'summary'} />
      <div className="mt-7" key={state.stage}>
        <Screen {...props} topic={topic} />
      </div>
    </>
  )
}

const TITLES = {
  first: 'Start with this one',
  twin: 'Now try its twin',
  backup: 'Let’s check with another one',
  final: 'One last question',
}

function QuestionScreen({
  question,
  topic,
  onAnswer,
}: {
  question: Question
  topic: Topic
  onAnswer: (value: number) => void
}) {
  return (
    <>
      <ScreenTitle>{TITLES[question.id]}</ScreenTitle>
      {question.id === 'twin' && <p className="mt-3">Use the same method you used before.</p>}
      <Card className="mt-5">
        <CardContent>
          <p className="text-xl leading-relaxed">{question.prompt}</p>
          {question.tex && <Maths tex={question.tex} className="mt-3 text-2xl" />}
          <AnswerForm topic={topic} onAnswer={onAnswer} />
        </CardContent>
      </Card>
    </>
  )
}

function Screen({ state, send, open, restart, topic }: FlowProps & { topic: Topic }) {
  const question = currentQuestion(state)
  if (question) {
    const onAnswer = (value: number) => {
      send({ type: 'answer', value })
      if (question.id !== 'twin' || classify(question, value) !== 'other' || Object.keys(topic.names).length === 0)
        return
      // Runs while the student works on the second twin. Nothing waits for it.
      const first = state.answers.first?.value ?? 0
      void askInvestigator({ topicId: topic.id, method: state.method, first, twin: value }).then((found) => {
        if (found?.source === 'ai') send({ type: 'idea', formula: found.formula })
      })
    }
    return <QuestionScreen question={question} topic={topic} onAnswer={onAnswer} />
  }

  const { first, twin, backup } = topic.questions
  const given = (id: 'first' | 'twin' | 'backup') => show(state.answers[id]?.value ?? 0) + topic.suffix
  const saveMethod = (text: string) => {
    send({ type: 'method', text })
    if (isVague(text)) return
    // Runs while the student works on the twin. Nothing waits for it.
    const method = cleanText(text)
    void askMatch({ topicId: topic.id, method }).then((found) => {
      if (found?.source === 'ai') send({ type: 'matched', method, label: found.label })
    })
  }
  const next = (label: string) => (
    <Button className="w-full sm:w-auto" onClick={() => send({ type: 'next' })}>
      {label}
    </Button>
  )

  switch (state.stage) {
    case 'first_wrong':
      return (
        <div className="space-y-6">
          <ScreenTitle>Not this time, and that’s fine</ScreenTitle>
          <p>
            You answered <strong>{given('first')}</strong>. The correct answer is{' '}
            <strong>{show(first.correct) + topic.suffix}</strong>. Here is one way to get there.
          </p>
          <Explanation topic={topic} question={first} title="How it works" />
          <section>
            <h2 className="text-2xl font-extrabold">Try another topic</h2>
            <p className="mt-1 mb-3">
              The next step here tests a method that already worked, so pick a different topic for now.
            </p>
            <TopicList open={open} except={topic.id} />
          </section>
        </div>
      )

    case 'method':
      return (
        <>
          <ScreenTitle>{given('first')} is correct. How did you get that?</ScreenTitle>
          <Card className="mt-5">
            <CardContent>
              <TextForm
                label="Your method, in one line"
                submit="Next"
                onSubmit={saveMethod}
                skip="Skip"
                onSkip={() => send({ type: 'method', text: '' })}
              />
            </CardContent>
          </Card>
        </>
      )

    case 'probe':
      return (
        <>
          <ScreenTitle>What did you do first with the numbers?</ScreenTitle>
          <Card className="mt-5">
            <CardContent>
              <TextForm
                label="A few words is plenty"
                submit="Next"
                onSubmit={saveMethod}
                skip="Skip"
                onSkip={() => send({ type: 'method', text: '' })}
              />
            </CardContent>
          </Card>
        </>
      )

    case 'held':
      return (
        <div className="space-y-5">
          <ScreenTitle>Your method held up</ScreenTitle>
          <p>
            <strong>{given('twin')}</strong> is correct. {heldNote(state)}
          </p>
          {state.method && (
            <p className="border-l-4 border-ruler pl-3 break-words">
              <span className="block text-base text-soft">Your method, in your words</span>“{state.method}”
            </p>
          )}
          {next('Try one last question')}
        </div>
      )

    case 'confirm': {
      const replies: [Reply, string][] = [
        ['yes', 'Yes'],
        ['no', 'No'],
        ['unsure', 'Not sure'],
      ]
      return (
        <div className="space-y-5">
          <ScreenTitle>It looks like you may have {topic.wrongDid}</ScreenTitle>
          <p>
            You answered <strong>{given('twin')}</strong>. {confirmLead(state)} Is that what you did?
          </p>
          <div className="flex flex-wrap gap-2">
            {replies.map(([reply, label]) => (
              <Button
                key={reply}
                variant="outline"
                className="min-w-20"
                onClick={() => send({ type: 'confirm', reply })}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      )
    }

    case 'calculation':
      return (
        <>
          <ScreenTitle>What calculation did you do?</ScreenTitle>
          <p className="mt-3">
            You got <strong>{given('twin')}</strong> for “{twin.short}”.
          </p>
          <Card className="mt-5">
            <CardContent>
              <TextForm
                label="Type the calculation you did"
                submit="Next"
                onSubmit={(text) => send({ type: 'calculation', text })}
                skip="Skip"
                onSkip={() => send({ type: 'calculation', text: '' })}
              />
            </CardContent>
          </Card>
        </>
      )

    case 'broke':
      return <BreakScreen state={state} send={send} />

    case 'explain': {
      const gotBackup = state.answers.backup?.outcome === 'correct'
      const shown = gotBackup ? twin : backup
      return (
        <div className="space-y-6">
          <ScreenTitle>{gotBackup ? 'That one is correct' : 'Here is how this one works'}</ScreenTitle>
          <p>
            {gotBackup && <>{given('backup')} is right. Let’s go back to the one before. </>}
            For “{shown.short}”, you answered <strong>{given(gotBackup ? 'twin' : 'backup')}</strong>. The correct
            answer is <strong>{show(shown.correct) + topic.suffix}</strong>.
          </p>
          {state.calculation && (
            <p className="border-l-4 border-ruler pl-3 break-words">
              <span className="block text-base text-soft">Your calculation for “{twin.short}”</span>
              {state.calculation}
            </p>
          )}
          <Idea state={state} send={send} />
          <Explanation topic={topic} question={shown} title="A rule that holds" />
          {next('Try it on one last question')}
        </div>
      )
    }

    default:
      return <Summary state={state} open={open} restart={restart} />
  }
}
