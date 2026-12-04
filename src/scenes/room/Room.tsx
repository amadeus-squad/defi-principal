import { useEffect, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { Book, type BookItem } from '../book/Book'
// @ts-expect-error sphere room is a JS module
import { mountSphereRoom } from './sphereRoom.js'
import './room.css'

export function Room({
  onBack,
}: ComponentProps<MuseumScreens['Room']>) {
  const ref = useRef<HTMLDivElement>(null)
  const [bookItem, setBookItem] = useState<BookItem | null>(null)

  useEffect(() => {
    const host = ref.current
    if (!host) return
    const dispose = mountSphereRoom(host, { onBack })
    return () => dispose?.()
  }, [onBack])

  useEffect(() => {
    const onCta = (event: Event) => {
      const detail = (event as CustomEvent).detail as { item?: BookItem } | undefined
      if (detail?.item) setBookItem(detail.item)
    }
    window.addEventListener('card-cta', onCta)
    return () => window.removeEventListener('card-cta', onCta)
  }, [])

  return (
    <>
      <div ref={ref} className="museum-room" />
      {bookItem && <Book item={bookItem} onClose={() => setBookItem(null)} />}
    </>
  )
}
