import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import '../../navigation/navigation.css'
import './gate.css'

export function Gate({ mode, onExplore }: ComponentProps<MuseumScreens['Gate']>) {
  return (
    <main className="museum-nav museum-gate" data-mode={mode}>
      <div className="museum-gate__scene" aria-hidden="true" />
      <div className="museum-gate__content">
        <NavigationHeading title="Où suis-je ?" />
        <p>Un portail s’ouvre dans l’obscurité.</p>
        <button className="museum-nav__action" type="button" onClick={onExplore}>
          Explorer <span aria-hidden="true">→</span>
        </button>
        {mode !== 'text' && <small className="museum-gate__credit">Illustration générée par IA</small>}
      </div>
    </main>
  )
}
