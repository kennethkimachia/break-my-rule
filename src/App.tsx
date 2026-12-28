import { useCallback, useEffect, useReducer } from 'react'
import type { FlowEvent } from '../shared/flow'
import { isTopicId, type TopicId } from '../shared/topics'
import { About } from './components/About'
import { Flow } from './components/Flow'
import { Home } from './components/Home'
import { Link, navigate, usePath } from './router'
import { load, progressReducer, save } from './storage'

export function App() {
  const path = usePath()
  const [progress, dispatch] = useReducer(progressReducer, undefined, load)
  useEffect(() => save(progress), [progress])

  const topicId = path.startsWith('/topic/') ? path.slice('/topic/'.length) : null
  const known = isTopicId(topicId) ? topicId : null

  const open = useCallback((id: TopicId) => {
    dispatch({ type: 'open', topicId: id })
    navigate(`/topic/${id}`)
  }, [])

  const hasSession = known !== null && progress.sessions[known] !== undefined
  useEffect(() => {
    // A shared link can land on a topic that was never opened here.
    if (known && !hasSession) dispatch({ type: 'open', topicId: known })
  }, [known, hasSession])

  const send = useCallback(
    (event: FlowEvent) => {
      if (known) dispatch({ type: 'flow', topicId: known, event })
    },
    [known],
  )

  const session = known ? progress.sessions[known] : undefined
  let page
  if (known) {
    page = session ? (
      <Flow
        key={known}
        state={session}
        send={send}
        open={open}
        restart={() => dispatch({ type: 'restart', topicId: known })}
      />
    ) : null
  } else if (path === '/about') {
    page = <About onClear={() => dispatch({ type: 'clear' })} />
  } else {
    page = <Home progress={progress} open={open} />
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between gap-4 py-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-extrabold">
          <img src="/favicon.svg" alt="" width="32" height="32" />
          Break My Rule
        </Link>
        <nav>
          <Link href="/about" className="link inline-block py-2" aria-current={path === '/about' ? 'page' : undefined}>
            About
          </Link>
        </nav>
      </header>
      <main className="grow pt-2 pb-16">{page}</main>
    </div>
  )
}
