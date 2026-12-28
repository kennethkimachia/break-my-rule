const MARKS = ['First', 'Method', 'Twin', 'Final']

export function ProgressRuler({ at, done }: { at: number; done: boolean }) {
  return (
    <ol className="ruler grid grid-cols-4 rounded-sm pt-4 pb-1.5" aria-label="Your progress">
      {MARKS.map((mark, i) => {
        const past = i < at || done
        const here = i === at && !done
        return (
          <li
            key={mark}
            aria-current={here ? 'step' : undefined}
            className="pl-1.5 text-[0.9rem] leading-tight whitespace-nowrap sm:pl-3 sm:text-base"
          >
            <span className={here ? 'border-b-4 border-ink font-extrabold' : ''}>{mark}</span>
            {past && (
              <>
                <span aria-hidden="true"> ✓</span>
                <span className="sr-only"> done</span>
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}
