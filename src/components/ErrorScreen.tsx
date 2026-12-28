import { Button } from '@/components/ui/button'
import { Component, type ReactNode } from 'react'
import { clear } from '../storage'

/** If anything goes wrong on screen, offer a clean start instead of a blank page. */
export class ErrorScreen extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto max-w-xl p-6">
        <h1 className="text-3xl font-extrabold">This page stopped working</h1>
        <p className="mt-3">Starting again clears the progress saved in this browser and usually fixes it.</p>
        <Button
          className="mt-5"
          onClick={() => {
            clear()
            location.assign('/')
          }}
        >
          Start again
        </Button>
      </main>
    )
  }
}
