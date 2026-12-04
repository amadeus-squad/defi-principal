import { JourneyCosette } from '../../cosette/JourneyCosette'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { SceneCanvas, type DiscoveryCard } from './SceneCanvas'
import '../../navigation/navigation.css'
import './gate.css'
import { withCoffee } from '../../loading/withCoffee'

const loadReveal = () => withCoffee(import('./revealScene'), 'reveal')

const FINALE_TEXT = 'Aujourd’hui 10/11/2046'

type Step = 'archives' | 'reveal' | 'skip' | 'continue'

/** Label, look and announcement of the single forward button for each step. */
const STEPS: Record<Step, { label: string; className: string; status: string; hint: string }> = {
  archives: { label: 'Accéder aux archives', hint: 'pour ouvrir la carte du musée.', className: 'museum-nav__action museum-discovery__action', status: '' },
  reveal: { label: 'Interagir', hint: 'pour révéler les souvenirs autour de l’orbe.', className: 'museum-nav__action museum-discovery__action', status: '' },
  skip: { label: 'Passer', hint: 'si tu veux terminer l’animation maintenant.', className: 'museum-nav__action museum-discovery__action', status: '' },
  continue: { label: 'Continuer', hint: 'pour voir ce que l’année 2046 nous révèle.', className: 'museum-nav__action museum-discovery__action', status: 'Les archives de 2027 à 2046 sont révélées.' },
}

export function Discovery({
  mode,
  revealing,
  onStartRevelation,
  onRevealFuture,
}: ComponentProps<MuseumScreens['Discovery']>) {
  const [selected, setSelected] = useState<DiscoveryCard | null>(null)
  const [sceneMode, setSceneMode] = useState(mode)
  const [sceneLive, setSceneLive] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [sequenceReady, setSequenceReady] = useState(false)
  const [finale, setFinale] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setSelected(null)
    window.dispatchEvent(new Event('museum:discovery-resume'))
  }, [])

  // A new render mode remounts the scene, so the sequence starts over.
  if (mode !== sceneMode) {
    setSceneMode(mode)
    setSceneLive(false)
    setPlaying(false)
    setSequenceReady(false)
    setFinale(false)
  }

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
    const onLive = () => setSceneLive(true)
    const onRevealed = () => setPlaying(true)
    const onReady = () => { setPlaying(false); setSequenceReady(true) }
    window.addEventListener('museum:discovery-scene-ready', onLive)
    window.addEventListener('museum:discovery-revealed', onRevealed)
    window.addEventListener('museum:discovery-sequence-ready', onReady)
    return () => {
      window.removeEventListener('museum:discovery-scene-ready', onLive)
      window.removeEventListener('museum:discovery-revealed', onRevealed)
      window.removeEventListener('museum:discovery-sequence-ready', onReady)
    }
  }, [])

  useEffect(() => {
    const goMaps = () => onRevealFuture()
    window.addEventListener('museum:discovery-go-maps', goMaps)
    return () => window.removeEventListener('museum:discovery-go-maps', goMaps)
  }, [onRevealFuture])

  // Without a live interactive scene (text or light mode, no WebGL) or once
  // the finale is shown, the way forward is the archives.
  let step: Step = 'archives'
  if (mode === 'full' && sceneLive && !finale) {
    if (sequenceReady) step = 'continue'
    else if (playing) step = 'skip'
    else step = 'reveal'
  }
  const { label, className, status, hint } = STEPS[step]

  const advance = () => {
    if (step === 'reveal') {
      window.dispatchEvent(new Event('museum:discovery-reveal'))
    } else if (step === 'skip') {
      window.dispatchEvent(new Event('museum:discovery-skip'))
    } else if (step === 'continue') {
      setFinale(true)
      window.dispatchEvent(new Event('museum:discovery-finale'))
    } else {
      onRevealFuture()
    }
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
        {step === 'reveal' && <p className="museum-discovery__hint" aria-hidden="true">Déplacez le curseur pour regarder.</p>}
        {/* One button for every step, so keyboard focus survives each change of label. */}
        <button type="button" className={className} onClick={advance}>
          {label} <span aria-hidden="true">→</span>
        </button>
        <p className="museum-discovery__sr" role="status">
          {finale ? FINALE_TEXT : status}
        </p>
      </div>

      <JourneyCosette stage="discovery" hint={`En 2046, sélectionne « ${label} » ${hint}`} textOnly={mode === 'text'} />

      {finale && (
        <div className="museum-discovery__finale">
          <h2 className="museum-discovery__finale-text">{FINALE_TEXT}</h2>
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
