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
        <span>Archives</span>
      </div>
      <div className="museum-discovery__stage">
        {mode !== 'text' && (
          <SceneCanvas
            className="museum-discovery__scene"
            interactive={mode === 'full'}
            load={loadReveal}
          />
        )}
        <div className="museum-discovery__sr">
          <NavigationHeading title="2046" className="museum-discovery__title" />
        </div>
      </div>
      <div className="museum-discovery__actions">
        <p className="museum-discovery__hint" aria-hidden="true">Déplacez le curseur pour regarder.</p>
        <button type="button" className="museum-nav__action museum-discovery__action" onClick={onRevealFuture}>
          Accéder aux archives <span aria-hidden="true">→</span>
        </button>
      </div>
    </main>
  )
}
