import { useCallback, useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { SceneCanvas, type DiscoveryCard } from './SceneCanvas'
import '../../navigation/navigation.css'
import './gate.css'

const loadReveal = () => import('./revealScene')

export function Discovery({
  mode,
  revealing,
  onStartRevelation,
  onRevealFuture: _onRevealFuture,
}: ComponentProps<MuseumScreens['Discovery']>) {
  const [selected, setSelected] = useState<DiscoveryCard | null>(null)
  const [sequenceReady, setSequenceReady] = useState(false)
  const [finale, setFinale] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setSelected(null)
    window.dispatchEvent(new Event('museum:discovery-resume'))
  }, [])

  useEffect(() => {
    if (!revealing) onStartRevelation()
  }, [revealing, onStartRevelation])

  useEffect(() => {
    if (!selected) return
    // Move focus into the dialog and hand it back to where it was on close.
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      // The close button is the dialog's only control: keep Tab from leaving it.
      if (event.key === 'Tab') {
        event.preventDefault()
        closeButton.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [selected, close])

  useEffect(() => {
    const onReady = () => setSequenceReady(true)
    window.addEventListener('museum:discovery-sequence-ready', onReady)
    return () => window.removeEventListener('museum:discovery-sequence-ready', onReady)
  }, [])

  const startFinale = () => {
    setSequenceReady(false)
    setFinale(true)
    window.dispatchEvent(new Event('museum:discovery-finale'))
  }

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
            onCardSelect={setSelected}
          />
        )}
        <div className="museum-discovery__sr">
          <NavigationHeading title="2046" className="museum-discovery__title" />
        </div>
      </div>
      <div className="museum-discovery__actions">
        {!finale && !sequenceReady && <p className="museum-discovery__hint" aria-hidden="true">Déplacez le curseur pour regarder.</p>}
        {sequenceReady && !finale && (
          <button type="button" className="museum-nav__action museum-discovery__action" onClick={startFinale}>
            Continuer <span aria-hidden="true">→</span>
          </button>
        )}
      </div>

      {finale && (
        <div className="museum-discovery__finale" aria-live="polite">
          <p className="museum-discovery__finale-text">Today 10/11/2046</p>
        </div>
      )}

      {selected && (
        // The backdrop only offers a pointer shortcut; Escape and the close button cover the keyboard.
        <div
          className="museum-discovery__popup"
          role="presentation"
          onClick={(event) => event.target === event.currentTarget && close()}
        >
          <article
            className={selected.future ? 'museum-discovery__card' : 'museum-discovery__card museum-discovery__card--hist'}
            role="dialog"
            aria-modal="true"
            aria-labelledby="museum-discovery-card-title"
          >
            <div className="museum-discovery__card-tag">
              {selected.future ? 'Scénario prospectif (non vérifié)' : 'Historique'} · {selected.year}
            </div>
            <div className="museum-discovery__card-countries">Pays : {selected.countries} | Domaine : {selected.domain}</div>
            <h2 id="museum-discovery-card-title">{selected.title}</h2>
            <img src={selected.image} alt={`Illustration : ${selected.title}`} />
            <h3>Résumé</h3>
            <p>{selected.brief}</p>
            <h3>Impact humain projeté</h3>
            <p>{selected.impact}</p>
            <button ref={closeButton} type="button" className="museum-discovery__card-close" onClick={close}>Fermer ✕</button>
          </article>
        </div>
      )}
    </main>
  )
}
