import { useEffect, useRef } from 'react'
import type { MountedCursorScene } from './cursorScene'

export interface DiscoveryCard {
  image: string
  title: string
  year: number
  future: boolean
  domain: string
  countries: string
  brief: string
  impact: string
}

type SceneLoader = () => Promise<{
  mountScene(
    host: HTMLDivElement,
    interactive: boolean,
    options?: { onCardSelect?: (card: DiscoveryCard) => void },
  ): MountedCursorScene | undefined
}>

export function SceneCanvas({
  className,
  interactive,
  load,
  enterAt,
  onCardSelect,
}: {
  className: string
  interactive: boolean
  load: SceneLoader
  enterAt?: number
  onCardSelect?: (card: DiscoveryCard) => void
}) {
  const scene = useRef<HTMLDivElement>(null)
  const mounted = useRef<MountedCursorScene>(undefined)
  const pendingEntry = useRef<number>(undefined)

  useEffect(() => {
    pendingEntry.current = enterAt
    if (enterAt !== undefined) mounted.current?.enter(enterAt)
  }, [enterAt])

  useEffect(() => {
    const host = scene.current
    if (!host || typeof WebGL2RenderingContext === 'undefined') return

    let active = true
    void load().then(({ mountScene }) => {
      if (!active) return
      mounted.current = mountScene(host, interactive, { onCardSelect })
      if (pendingEntry.current !== undefined) mounted.current?.enter(pendingEntry.current)
    }).catch(() => {
      // The screen retains its HTML or CSS fallback when WebGL cannot initialize.
    })

    return () => {
      active = false
      mounted.current?.dispose()
      mounted.current = undefined
    }
  }, [interactive, load, onCardSelect])

  return <div ref={scene} className={className} aria-hidden="true" />
}
