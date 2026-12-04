import { Component, lazy, Suspense, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { LINES } from './lines'
import { speak, stopVoice, voiceBase } from './voice'
import type { MnemoClip } from './useMnemoStore'
import './journey-cosette.css'

const JourneyModel = lazy(() => import('./JourneyModel'))
const journeyVoiceBase = voiceBase() ?? `${import.meta.env.BASE_URL}mnemo/voice/`

const journey = {
  landing: { clips: ['appear', 'talk'], progress: 0.15, line: 'Bienvenue au musée ! Sélectionne « Plonger dans le musée » pour rejoindre le portail.' },
  gate: { clips: ['point'], progress: 0.25, line: 'Sélectionne « Explorer » pour franchir le portail et commencer la visite.' },
  discovery: { clips: ['think', 'talk'], progress: 0.45, line: 'Découvrons ce que 2046 nous réserve.' },
  map: { clips: ['point'], progress: 0.6, line: 'Choisis une salle sur la carte, puis sélectionne « Entrer dans la salle ».' },
  room: { clips: ['think'], progress: 0.75, line: 'Ouvre une archive, lis ses chapitres, puis sélectionne « Restaurer le souvenir ».' },
  restored: { clips: ['celebrate'], progress: 0.9, line: 'Un souvenir de plus ! Explore une autre archive ou sélectionne « Terminer la visite ».' },
  returning: { clips: ['sleep', 'wake', 'talk'], progress: 1, line: 'Sélectionne « Arriver en 2026 » pour revenir à ton époque.' },
  end: { clips: ['celebrate', 'disappear'], progress: 1, line: 'À bientôt, et merci pour la visite !' },
} as const satisfies Record<string, { clips: readonly MnemoClip[]; progress: number; line: string }>

export type JourneyStage = keyof typeof journey

const journeyVoice = {
  landing: LINES.hello,
  gate: LINES.hello,
  discovery: LINES.howto,
  map: LINES.howto,
  room: LINES.place('nearMemory'),
  restored: LINES.done,
  returning: LINES.done,
  end: LINES.all,
} satisfies Record<JourneyStage, (typeof LINES)['hello']>

class CosetteCanvasBoundary extends Component<Readonly<{ children: ReactNode }>, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function JourneyCosette({ stage, hint, textOnly = false }: Readonly<{
  stage: JourneyStage
  hint?: string
  textOnly?: boolean
}>) {
  const { clips, progress, line } = journey[stage]
  const model = useRef<HTMLDivElement>(null)
  const voice = journeyVoice[stage]
  useEffect(() => stopVoice, [stage])

  useEffect(() => {
    const surface = model.current
    if (!surface) return

    function follow(event: PointerEvent) {
      if (!surface || event.pointerType === 'touch') return
      const horizontal = (event.clientX / window.innerWidth - 0.5) * 48
      const vertical = (event.clientY / window.innerHeight - 0.5) * 28
      surface.style.setProperty('--cosette-pointer-x', `${horizontal}px`)
      surface.style.setProperty('--cosette-pointer-y', `${vertical}px`)
    }

    window.addEventListener('pointermove', follow, { passive: true })
    return () => window.removeEventListener('pointermove', follow)
  }, [stage, textOnly])

  return (
    <figure className="journey-cosette" data-stage={stage}>
      {!textOnly && typeof WebGL2RenderingContext !== 'undefined' && (
        <div key={stage} ref={model} className="journey-cosette__model" aria-hidden="true">
          <CosetteCanvasBoundary>
            <Suspense fallback={null}>
              <JourneyModel clips={clips} progress={progress} />
            </Suspense>
          </CosetteCanvasBoundary>
        </div>
      )}
      <figcaption>
        <strong>Cosette, gardienne des souvenirs</strong>
        <span role="status">{hint ?? line}</span>
        <button
          type="button"
          className="journey-cosette__listen"
          onClick={() => speak(voice.voice ?? [], journeyVoiceBase)}
        >
          Écouter Cosette
        </button>
      </figcaption>
    </figure>
  )
}
