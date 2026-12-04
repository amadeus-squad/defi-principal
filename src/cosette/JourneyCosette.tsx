import { Component, lazy, Suspense, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import type { MnemoClip } from './useMnemoStore'
import lines from './journey-lines.fr.json'
import { speak, stopVoice, voiceBase } from './voice'
import './journey-cosette.css'

const JourneyModel = lazy(() => import('./JourneyModel'))

const journey = {
  landing: { clips: ['appear', 'talk'], progress: 0.15 },
  gate: { clips: ['point'], progress: 0.25 },
  discovery: { clips: ['think', 'talk'], progress: 0.45 },
  map: { clips: ['point'], progress: 0.6 },
  room: { clips: ['think'], progress: 0.75 },
  restored: { clips: ['celebrate'], progress: 0.9 },
  returning: { clips: ['sleep', 'wake', 'talk'], progress: 1 },
  end: { clips: ['celebrate', 'disappear'], progress: 1 },
} as const satisfies Record<string, { clips: readonly MnemoClip[]; progress: number }>

const journeyVoiceBase = voiceBase({
  ...import.meta.env,
  VITE_COSETTE_VOICE: import.meta.env.VITE_COSETTE_VOICE ?? 'on',
})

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

export function JourneyCosette({ stage, lineId = stage, textOnly = false }: Readonly<{
  stage: JourneyStage
  lineId?: keyof typeof lines
  textOnly?: boolean
}>) {
  const { clips, progress } = journey[stage]
  const model = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    if (journeyVoiceBase) return stopVoice
  }, [lineId])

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
        <span role="status">{lines[lineId]}</span>
        {journeyVoiceBase && (
          <button type="button" className="journey-cosette__listen" onClick={() => speak([`journey.${lineId}`], journeyVoiceBase)}>
            Écouter Cosette
          </button>
        )}
      </figcaption>
    </figure>
  )
}
