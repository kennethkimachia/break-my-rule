import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Check, X } from 'lucide-react'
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

/**
 * Our own formulas, never student text. The fixed ones were rendered at build
 * time. Practice ones load KaTeX when first needed, with plain text until then.
 */
export function Maths({ tex, plain, className = '' }: { tex: string; plain?: string; className?: string }) {
  const [html, setHtml] = useState(maths[tex])
  useEffect(() => {
    if (maths[tex]) return setHtml(maths[tex])
    let current = true
    import('katex')
      .then(({ default: katex }) => current && setHtml(katex.renderToString(tex, { displayMode: true })))
      .catch(() => {}) // The plain text says the same thing.
    return () => {
      current = false
    }
  }, [tex])
  if (!html) return plain ? <p className={`py-1 text-center ${className}`}>{plain}</p> : null
  return (
    <div className={`overflow-x-auto overflow-y-hidden py-1 ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
  )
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
      <Label htmlFor={id}>
        Your answer
        {topic.unit && <span className="font-normal text-soft"> ({topic.unit === '%' ? 'percent' : topic.unit})</span>}
      </Label>
      <div className="mt-1 flex gap-3">
        <Input
          ref={input}
          id={id}
          className="max-w-48"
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
        <Button type="submit">Check</Button>
      </div>
      <p
        id={`${id}-help`}
        role={error ? 'alert' : undefined}
        className={`mt-2 text-base ${error ? 'font-bold text-broke' : 'text-soft'}`}
      >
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
  /** Shows it as a text link, so writing something is the obvious choice. */
  quietSkip?: boolean
  onSkip: () => void
  /** Move the cursor here when the box appears. */
  focus?: boolean
}

export function TextForm({ label, submit, onSubmit, skip, quietSkip = false, onSkip, focus = false }: TextFormProps) {
  const [text, setText] = useState('')
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focus) input.current?.focus({ preventScroll: true })
  }, [focus])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(text)
        setText('')
      }}
    >
      <Label htmlFor={id}>{label}</Label>
      <Input
        ref={input}
        id={id}
        className="mt-2"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={MAX_TEXT_LENGTH}
        autoComplete="off"
        aria-describedby={`${id}-privacy`}
      />
      <p id={`${id}-privacy`} className="mt-2 text-base text-soft">
        Please don’t type your name or personal details.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button type="submit">{submit}</Button>
        <Button
          variant={quietSkip ? 'link' : 'outline'}
          className={quietSkip ? 'h-auto min-h-11 px-0 text-base font-normal text-soft underline' : ''}
          onClick={onSkip}
        >
          {skip}
        </Button>
      </div>
    </form>
  )
}

/** A tick or cross that always comes with words, never colour alone. */
export function Verdict({ good, children }: { good: boolean; children: ReactNode }) {
  return (
    <p className={`flex gap-2 font-bold ${good ? 'text-held' : 'text-broke'}`}>
      {good ? (
        <Check className="mt-0.5 size-5 shrink-0" strokeWidth={3} aria-hidden />
      ) : (
        <X className="mt-0.5 size-5 shrink-0" strokeWidth={3} aria-hidden />
      )}
      <span>{children}</span>
    </p>
  )
}
