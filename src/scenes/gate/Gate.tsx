import { useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { SceneCanvas } from './SceneCanvas'
import '../../navigation/navigation.css'
import './gate.css'

const loadPortal = () => import('./portalScene')
const enterDelayMs = 1300

export function Gate({ mode, onExplore }: ComponentProps<MuseumScreens['Gate']>) {
  const [entering, setEntering] = useState(false)
  const transition = useRef<number | null>(null)

  useEffect(() => () => {
    if (transition.current !== null) window.clearTimeout(transition.current)
  }, [])

  function enter() {
    if (transition.current !== null) return
    setEntering(true)
    transition.current = window.setTimeout(onExplore, enterDelayMs)
  }

  return (
    <main className="museum-nav museum-gate" data-mode={mode} aria-busy={entering}>
      {mode !== 'text' && (
        <SceneCanvas className="museum-gate__scene" interactive={mode === 'full'} load={loadPortal} />
      )}
      <div className="museum-gate__content">
        <NavigationHeading title="Où suis-je ?" />
        <button
          className="museum-nav__action museum-gate__action"
          type="button"
          disabled={entering}
          onClick={enter}
        >
          Explorer <span aria-hidden="true">↓</span>
        </button>
      </div>
      {entering && mode !== 'text' && (
        <div
          className="museum-gate__fade"
          style={{ animationDuration: `${enterDelayMs}ms` }}
          aria-hidden="true"
        />
      )}
    </main>
  )
}
