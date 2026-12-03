import { useEffect } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { SceneCanvas } from './SceneCanvas'
import '../../navigation/navigation.css'
import './gate.css'

const loadReveal = () => import('./revealScene')

export function Discovery({
  mode,
  revealing,
  onStartRevelation,
  onRevealFuture,
}: ComponentProps<MuseumScreens['Discovery']>) {
  useEffect(() => {
    if (!revealing) onStartRevelation()
  }, [revealing, onStartRevelation])

  return (
    <main className="museum-nav museum-discovery" data-mode={mode}>
      <div className="museum-discovery__chrome" aria-hidden="true">
        <span>Musée Amadeus</span>
        <span>2006 — 2046</span>
      </div>
      <div className="museum-discovery__stage">
        {mode !== 'text' && (
          <SceneCanvas
            className="museum-discovery__scene"
            interactive={mode === 'full'}
            load={loadReveal}
          />
        )}
        <div className="museum-discovery__titleblock">
          <p className="museum-discovery__eyebrow">Archives de l’humanité</p>
          <NavigationHeading title="2046" className="museum-discovery__title" />
          <span className="museum-discovery__rule" aria-hidden="true" />
        </div>
      </div>
      <div className="museum-discovery__actions">
        <button type="button" className="museum-nav__action museum-discovery__action" onClick={onRevealFuture}>
          Accéder aux archives <span aria-hidden="true">→</span>
        </button>
      </div>
    </main>
  )
}
