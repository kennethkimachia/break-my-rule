import type { ReactNode } from 'react'
import { Verdict } from './ui'

/** The student's words written on a ruler that has snapped. */
export function BrokenRuler({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="overflow-hidden pb-4">
      <figcaption className="mb-1 font-bold">{label}</figcaption>
      <div className="flex">
        <div className="ruler ruler-long min-w-0 grow py-5 pr-8 pl-4">
          <p className="text-xl leading-snug font-bold break-words">{children}</p>
        </div>
        <div className="ruler ruler-end w-12 shrink-0 sm:w-20" aria-hidden="true" />
      </div>
    </figure>
  )
}

export interface Case {
  title: string
  question: ReactNode
  lines: [label: string, value: string][]
}

function CaseCard({ good, title, question, lines }: Case & { good: boolean }) {
  return (
    <div
      className={`rounded-lg border-2 p-3 sm:p-5 ${good ? 'border-held bg-held-pale' : 'border-broke bg-broke-pale'}`}
    >
      <div className="text-base leading-snug sm:text-lg">
        <Verdict good={good}>{title}</Verdict>
      </div>
      <p className="mt-2 text-base leading-snug sm:text-lg">{question}</p>
      <dl className="mt-3 space-y-2">
        {lines.map(([label, value]) => (
          <div key={label}>
            <dt className="text-base leading-tight text-soft">{label}</dt>
            <dd className="text-2xl leading-tight font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Where the rule worked and where it broke, always side by side. */
export function WorkedAndBroke({ worked, broke }: { worked: Case; broke: Case }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      <CaseCard good {...worked} />
      <CaseCard good={false} {...broke} />
    </div>
  )
}
