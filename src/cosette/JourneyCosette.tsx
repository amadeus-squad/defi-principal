import { Component, lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import type { MnemoClip } from './useMnemoStore'
import './journey-cosette.css'

const JourneyModel = lazy(() => import('./JourneyModel'))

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

  return (
    <figure className="journey-cosette" data-stage={stage}>
      {!textOnly && typeof WebGL2RenderingContext !== 'undefined' && (
        <div key={stage} className="journey-cosette__model" aria-hidden="true">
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
      </figcaption>
    </figure>
  )
}
