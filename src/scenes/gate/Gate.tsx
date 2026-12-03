import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { PortalScene } from './PortalScene'
import '../../navigation/navigation.css'
import './gate.css'

export function Gate({ mode, onExplore }: ComponentProps<MuseumScreens['Gate']>) {
  return (
    <main className="museum-nav museum-gate" data-mode={mode}>
      {mode !== 'text' && <PortalScene interactive={mode === 'full'} />}
      <div className="museum-gate__content">
        <NavigationHeading title="Où suis-je ?" />
        <button className="museum-nav__action museum-gate__action" type="button" onClick={onExplore}>
          Explorer <span aria-hidden="true">→</span>
        </button>
      </div>
    </main>
  )
}
