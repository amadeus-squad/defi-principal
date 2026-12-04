import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { SceneCanvas } from './SceneCanvas'
import { gateEntry } from './gateEntry'
import '../../navigation/navigation.css'
import './gate.css'

const GateCosette = lazy(() => import('./GateCosette'))

class CosetteCanvasBoundary extends Component<Readonly<{ children: ReactNode }>, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const loadPortal = () => import('./portalScene')
const staticFadeDelayMs = 325
const staticFadeMs = 975

export function Gate({ mode, onExplore }: ComponentProps<MuseumScreens['Gate']>) {
  const [entry, setEntry] = useState<{ startedAt: number; moveCamera: boolean } | null>(null)
  const transition = useRef<number | null>(null)
  const fadeDelay = entry?.moveCamera ? gateEntry.fadeDelayMs : staticFadeDelayMs
  const fadeDuration = entry?.moveCamera ? gateEntry.fadeMs : staticFadeMs

  useEffect(() => () => {
    if (transition.current !== null) window.clearTimeout(transition.current)
  }, [])

  function enter() {
    if (transition.current !== null) return

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const moveCamera = mode === 'full' && !reducedMotion
    const duration = moveCamera
      ? gateEntry.fadeDelayMs + gateEntry.fadeMs
      : staticFadeDelayMs + staticFadeMs

    setEntry({ startedAt: performance.now(), moveCamera })
    transition.current = window.setTimeout(onExplore, duration)
  }

  return (
    <main className="museum-nav museum-gate" data-mode={mode} aria-busy={entry !== null}>
      {mode !== 'text' && (
        <SceneCanvas
          className="museum-gate__scene"
          interactive={mode === 'full'}
          load={loadPortal}
          enterAt={entry?.moveCamera ? entry.startedAt : undefined}
        />
      )}
      <figure className="museum-gate__cosette">
        {mode !== 'text' && typeof WebGL2RenderingContext !== 'undefined' && (
          <div className="museum-gate__cosette-model" aria-hidden="true">
            <CosetteCanvasBoundary>
              <Suspense fallback={null}><GateCosette /></Suspense>
            </CosetteCanvasBoundary>
          </div>
        )}
        <figcaption>Cosette, gardienne des souvenirs</figcaption>
      </figure>
      <div className="museum-gate__content">
        <NavigationHeading title="Où suis-je ?" />
        <button
          className="museum-nav__action museum-gate__action"
          type="button"
          disabled={entry !== null}
          onClick={enter}
        >
          Explorer <span aria-hidden="true">↓</span>
        </button>
      </div>
      {entry && mode !== 'text' && (
        <div
          className="museum-gate__fade"
          style={{ animationDelay: `${fadeDelay}ms`, animationDuration: `${fadeDuration}ms` }}
          aria-hidden="true"
        />
      )}
    </main>
  )
}
