import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  cleanText,
  currentQuestion,
  isVague,
  missedFirst,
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
import { Link } from '../router'
import { ProgressRuler } from './ProgressRuler'
import { PracticeButton, Summary } from './Summary'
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
      <ProgressRuler at={progress(state.stage)} done={['summary', 'practice', 'practice_done'].includes(state.stage)} />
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
  practice: 'Practice with new numbers',
}

interface QuestionScreenProps {
  title: string
  lead?: ReactNode
  question: Question
  topic: Topic
  onAnswer: (value: number) => void
  children?: ReactNode
}

function QuestionScreen({ title, lead, question, topic, onAnswer, children }: QuestionScreenProps) {
  return (
    <>
      <ScreenTitle>{title}</ScreenTitle>
      {lead && <p className="mt-3">{lead}</p>}
      <Card className="mt-5">
        <CardContent>
          <p className="text-xl leading-relaxed">{question.prompt}</p>
          {question.tex && <Maths tex={question.tex} plain={question.short} className="mt-3 text-2xl" />}
          <AnswerForm topic={topic} onAnswer={onAnswer} />
        </CardContent>
      </Card>
      {children}
    </>
  )
}

function Screen({ state, send, open, restart, topic }: FlowProps & { topic: Topic }) {
  const question = currentQuestion(state)
  const missed = missedFirst(state)
  if (question) {
    const onAnswer = (value: number) => {
      send({ type: 'answer', value })
      // Only when they got the first question right and no known rule fits the twin.
      const mystery = question.id === 'twin' && !missed && classify(question, value) === 'other'
      if (!mystery || Object.keys(topic.names).length === 0) return
      // Runs while the student works on the second twin. Nothing waits for it.
      const first = state.answers.first?.value ?? 0
      void askInvestigator({ topicId: topic.id, method: state.method, first, twin: value }).then((found) => {
        if (found?.source === 'ai') send({ type: 'idea', formula: found.formula })
      })
    }
    if (state.stage === 'first_retry') {
      return (
        <QuestionScreen
          title="Not quite"
          lead="Check your working and try once more."
          question={question}
          topic={topic}
          onAnswer={onAnswer}
        >
          <Button variant="outline" className="mt-5" onClick={() => send({ type: 'show_how' })}>
            Show me how
          </Button>
        </QuestionScreen>
      )
    }
    if (question.id === 'practice') {
      return (
        <QuestionScreen
          title={TITLES.practice}
          lead="This one is optional. Stop whenever you like."
          question={question}
          topic={topic}
          onAnswer={onAnswer}
        >
          <Button variant="outline" className="mt-5" onClick={() => send({ type: 'next' })}>
            Stop practising
          </Button>
        </QuestionScreen>
      )
    }
    let title = TITLES[question.id]
    let lead = question.id === 'twin' ? 'Use the same method you used before.' : ''
    if (missed && question.id === 'twin') {
      title = 'Same idea, new numbers'
      lead = 'Use the method you just saw.'
    }
    // On this path a correct second twin leads straight here, so say so.
    if (question.id === 'final' && missed && state.answers.twin?.outcome === 'other') {
      if (state.answers.backup?.outcome === 'correct') lead = 'That one is correct.'
    }
    return <QuestionScreen title={title} lead={lead} question={question} topic={topic} onAnswer={onAnswer} />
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
          <ScreenTitle>Here is how this one works</ScreenTitle>
          <p>
            You answered <strong>{given('first')}</strong>. The correct answer is{' '}
            <strong>{show(first.correct) + topic.suffix}</strong>.
          </p>
          <Explanation topic={topic} question={first} title="How it works" />
          {next('Now try it with new numbers')}
          <p className="text-base">
            <Link href="/" className="link">
              Try another topic
            </Link>
          </p>
        </div>
      )

    case 'twin_steps':
      return (
        <div className="space-y-6">
          <ScreenTitle>Let’s look at the steps</ScreenTitle>
          <p>
            For “{twin.short}”, you answered <strong>{given('twin')}</strong>. The correct answer is{' '}
            <strong>{show(twin.correct) + topic.suffix}</strong>.
          </p>
          <Explanation topic={topic} question={twin} title="Step by step" />
          {next('Try another one')}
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
                skip="I’m not sure how to explain it"
                quietSkip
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
                skip="I’m not sure how to explain it"
                quietSkip
                onSkip={() => send({ type: 'method', text: '' })}
              />
            </CardContent>
          </Card>
        </>
      )

    case 'held':
      return (
        <div className="space-y-5">
          <ScreenTitle>{missed ? 'That method held up with new numbers' : 'Your method held up'}</ScreenTitle>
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
            {state.answers[shown.id as 'twin' | 'backup']?.outcome === 'wrong_rule' && (
              <> Your answer is what you get if you {topic.wrongDo}.</>
            )}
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

    case 'practice_done': {
      const last = state.practice?.at(-1)
      const asked = topic.practice(last?.key ?? '')
      if (!last?.given || !asked) return <Summary state={state} send={send} open={open} restart={restart} />
      const right = last.given.outcome === 'correct'
      return (
        <div className="space-y-6">
          <ScreenTitle>{right ? 'That one is correct' : 'Let’s look at the steps'}</ScreenTitle>
          <p>
            For “{asked.short}”, you answered <strong>{show(last.given.value) + topic.suffix}</strong>
            {right ? (
              ', and that is right.'
            ) : (
              <>
                . The correct answer is <strong>{show(asked.correct) + topic.suffix}</strong>.
                {last.given.outcome === 'wrong_rule' && <> Your answer is what you get if you {topic.wrongDo}.</>}
              </>
            )}
          </p>
          {!right && <Explanation topic={topic} question={asked} title="Step by step" />}
          <div className="flex flex-wrap gap-3">
            <PracticeButton state={state} send={send} />
            <Button variant="outline" onClick={() => send({ type: 'next' })}>
              Finish
            </Button>
          </div>
        </div>
      )
    }

    default:
      return <Summary state={state} send={send} open={open} restart={restart} />
  }
}
