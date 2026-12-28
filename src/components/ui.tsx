import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import maths from 'virtual:maths'
import { MAX_ANSWER_LENGTH, parseAnswer } from '../../shared/answers'
import { MAX_TEXT_LENGTH } from '../../shared/flow'
import type { Topic } from '../../shared/topics'

/** The main heading of a screen. Takes focus when the screen changes. */
export function ScreenTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <h1 ref={ref} tabIndex={-1} className="text-3xl leading-tight font-extrabold sm:text-4xl">
      {children}
    </h1>
  )
}

/** Maths rendered by KaTeX at build time. Only ever shows our own formulas. */
export function Maths({ tex, className = '' }: { tex: string; className?: string }) {
  const html = maths[tex]
  if (!html) return <p className={className}>{tex}</p>
  return <div className={`overflow-x-auto overflow-y-hidden py-1 ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
}

export function AnswerForm({ topic, onAnswer }: { topic: Topic; onAnswer: (value: number) => void }) {
  const [raw, setRaw] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  const fail = (message: string) => {
    setError(message)
    input.current?.focus()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = parseAnswer(raw)
    if (value === null) return fail(`That doesn’t look like one number. ${topic.answerHint}`)
    if (topic.unit === '%' && value > 0 && value < 1 && !raw.includes('%')) {
      return fail('Please answer as a percentage. For a half, type 50.')
    }
    onAnswer(value)
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5">
      <label htmlFor={id} className="font-bold">
        Your answer{topic.unit && <span className="font-normal text-soft"> ({topic.unit === '%' ? 'percent' : topic.unit})</span>}
      </label>
      <div className="mt-1 flex gap-3">
        <input
          ref={input}
          id={id}
          className="field max-w-48"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value)
            setError('')
          }}
          maxLength={MAX_ANSWER_LENGTH}
          inputMode={topic.id === 'area' || topic.id === 'powers' ? 'text' : 'decimal'}
          autoComplete="off"
          aria-invalid={error !== ''}
          aria-describedby={`${id}-help`}
        />
        <button className="button button-main">Check</button>
      </div>
      <p id={`${id}-help`} role={error ? 'alert' : undefined} className={`mt-2 text-base ${error ? 'font-bold text-broke' : 'text-soft'}`}>
        {error || topic.answerHint}
      </p>
    </form>
  )
}

interface TextFormProps {
  label: ReactNode
  submit: string
  onSubmit: (text: string) => void
  /** Label for the button that moves on without writing anything. */
  skip: string
  onSkip: () => void
  busy?: boolean
}

export function TextForm({ label, submit, onSubmit, skip, onSkip, busy = false }: TextFormProps) {
  const [text, setText] = useState('')
  const id = useId()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        onSubmit(text)
        setText('')
      }}
    >
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        className="field mt-2"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX_TEXT_LENGTH}
        autoComplete="off"
        aria-describedby={`${id}-privacy`}
      />
      <p id={`${id}-privacy`} className="mt-2 text-base text-soft">
        Please don’t type your name or personal details.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="button button-main" disabled={busy}>
          {submit}
        </button>
        <button type="button" className="button button-plain" onClick={onSkip}>
          {skip}
        </button>
      </div>
    </form>
  )
}

/** A tick or cross that always comes with words, never colour alone. */
export function Verdict({ good, children }: { good: boolean; children: ReactNode }) {
  return (
    <p className={`flex items-baseline gap-2 font-bold ${good ? 'text-held' : 'text-broke'}`}>
      <span aria-hidden="true">{good ? '✓' : '✗'}</span>
      <span>{children}</span>
    </p>
  )
}
