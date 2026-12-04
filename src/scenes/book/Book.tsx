import { useEffect, useRef } from 'react'
// @ts-expect-error JS module
import { mountBook } from './book.js'
import './book.css'

export interface BookItem {
  title?: string
  year?: string | number
  kind?: string
  summary?: string
  brief?: string
  impact?: string
  countries?: string
  domain?: string
  image?: string
  detailImage?: string
}

export function Book({ item, onClose }: { item: BookItem; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = ref.current
    if (!host) return
    const dispose = mountBook(host, { item, onClose })
    return () => dispose?.()
  }, [item, onClose])

  return (
    <div ref={ref} className="museum-book" role="dialog" aria-modal="true" aria-label={item.title || 'Archive record'}>
      <button type="button" className="museum-book__close" onClick={onClose}>Fermer ✕</button>
    </div>
  )
}
