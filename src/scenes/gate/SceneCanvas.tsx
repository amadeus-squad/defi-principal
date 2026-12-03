import { useEffect, useRef } from 'react'

type SceneLoader = () => Promise<{
  mountScene(host: HTMLDivElement, interactive: boolean): (() => void) | undefined
}>

export function SceneCanvas({
  className,
  interactive,
  load,
}: {
  className: string
  interactive: boolean
  load: SceneLoader
}) {
  const scene = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = scene.current
    if (!host || typeof WebGL2RenderingContext === 'undefined') return

    let active = true
    let unmount: (() => void) | undefined

    void load().then(({ mountScene }) => {
      if (active) unmount = mountScene(host, interactive)
    }).catch(() => {
      // The screen retains its HTML or CSS fallback when WebGL cannot initialize.
    })

    return () => {
      active = false
      unmount?.()
    }
  }, [interactive, load])

  return <div ref={scene} className={className} aria-hidden="true" />
}
