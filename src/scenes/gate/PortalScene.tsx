import { useEffect, useRef } from 'react'

export function PortalScene({ interactive }: { interactive: boolean }) {
  const scene = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = scene.current
    if (!host || typeof WebGL2RenderingContext === 'undefined') return

    let active = true
    let unmount: (() => void) | undefined

    void import('./portalScene').then(({ mountPortal }) => {
      if (active) unmount = mountPortal(host, interactive)
    }).catch(() => {
      // The CSS scene keeps the portal visible when WebGL cannot initialize.
    })

    return () => {
      active = false
      unmount?.()
    }
  }, [interactive])

  return <div ref={scene} className="museum-gate__scene" aria-hidden="true" />
}
