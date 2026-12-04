import { useCallback, useEffect, useState } from 'react'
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
  onRevealFuture,
}: ComponentProps<MuseumScreens['Discovery']>) {
  const [selected, setSelected] = useState<DiscoveryCard | null>(null)
  const [sequenceReady, setSequenceReady] = useState(false)
  const [finale, setFinale] = useState(false)
  const close = useCallback(() => {
    setSelected(null)
    window.dispatchEvent(new Event('museum:discovery-resume'))
  }, [])

  useEffect(() => {
    if (!revealing) onStartRevelation()
  }, [revealing, onStartRevelation])

  useEffect(() => {
    if (!selected) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, close])

  useEffect(() => {
    const onReady = () => setSequenceReady(true)
    window.addEventListener('museum:discovery-sequence-ready', onReady)
    return () => window.removeEventListener('museum:discovery-sequence-ready', onReady)
  }, [])

  useEffect(() => {
    const goMaps = () => onRevealFuture()
    window.addEventListener('museum:discovery-go-maps', goMaps)
    return () => window.removeEventListener('museum:discovery-go-maps', goMaps)
  }, [onRevealFuture])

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
          <p className="museum-discovery__finale-text">Aujourd&apos;hui 10/11/2046</p>
        </div>
      )}

      {selected && (
        <div className="museum-discovery__popup" onClick={(event) => event.target === event.currentTarget && close()} role="dialog" aria-modal="true" aria-label={selected.title}>
          <article className={`museum-discovery__card${selected.future ? '' : ' museum-discovery__card--hist'}`}>
            <div className="museum-discovery__card-tag">
              {selected.future ? 'Scénario prospectif (non vérifié)' : 'Historique'} · {selected.year}
            </div>
            <div className="museum-discovery__card-countries">Pays : {selected.countries} | Domaine : {selected.domain}</div>
            <h2>{selected.title}</h2>
            <img src={selected.image} alt="" />
            <h3>Résumé</h3>
            <p>{selected.brief}</p>
            <h3>Impact humain projeté</h3>
            <p>{selected.impact}</p>
            <button type="button" className="museum-discovery__card-close" onClick={close}>Fermer ✕</button>
          </article>
        </div>
      )}
    </main>
  )
}
