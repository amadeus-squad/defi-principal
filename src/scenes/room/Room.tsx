import { useEffect, useRef } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
// @ts-expect-error sphere room is a JS module
import { mountSphereRoom } from './sphereRoom.js'
import './room.css'

export function Room({
  onBack,
}: ComponentProps<MuseumScreens['Room']>) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = ref.current
    if (!host) return
    const dispose = mountSphereRoom(host, { onBack })
    return () => dispose?.()
  }, [onBack])

  return <div ref={ref} className="museum-room" />
}
