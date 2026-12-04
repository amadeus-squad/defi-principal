import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Achievement } from '../../app/contracts'
import { categoryLabels, countryName } from '../../i18n/fr/interface'
import './book.css'

export function Book({ achievement, onClose }: Readonly<{ achievement: Achievement; onClose: () => void }>) {
  const ref = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useLayoutEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  useEffect(() => {
    const host = stage.current!
    let active = true
    let dispose: (() => void) | undefined
    // @ts-expect-error JavaScript scene module
    void import('./book.js').then(({ mountBook }) => {
      if (!active) return
      dispose = mountBook(host, { item: {
        title: achievement.title,
        year: achievement.year,
        kind: achievement.kind,
        summary: achievement.summary,
        impact: achievement.story.humanImpact,
        countries: achievement.countries.map(countryName).join(' · '),
        domain: categoryLabels[achievement.category],
        image: achievement.image.src,
        detailImage: achievement.image.detailSrc,
      }, onError: () => { if (active) setFailed(true) } })
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; dispose?.() }
  }, [achievement])

  return (
    <dialog ref={ref} className="museum-book" aria-label={`Livre en 3D : ${achievement.title}`}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose() }}>
      <button type="button" className="museum-book__close" onClick={onClose}>Quitter la 3D</button>
      <div ref={stage} className="museum-book__stage" />
      {failed && <p className="museum-book__error" role="status">La 3D est indisponible. Quittez la 3D pour reprendre la lecture.</p>}
    </dialog>
  )
}
