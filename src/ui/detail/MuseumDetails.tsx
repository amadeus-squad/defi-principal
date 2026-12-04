import { useId, useLayoutEffect, useRef } from 'react'
import type { MuseumDetailsProps } from '../../app/screens'
import { ArchiveBook } from './ArchiveBook'
import { categoryLabels, countryName, interfaceLabels } from '../../i18n/fr/interface'
import { archiveClassification } from './archiveLabels'
import type { RelatedArchive } from './archiveLabels'
import './museum-details.css'

interface DetailsProps extends MuseumDetailsProps {
  relatedCatalogue?: readonly RelatedArchive[]
  allowImmersive?: boolean
}

export function MuseumDetails({
  achievement,
  mode,
  restored,
  onClose,
  onOpenBook,
  onRestore,
  onSelectRelated,
  relatedCatalogue,
  allowImmersive,
}: DetailsProps) {
  const surfaceRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const isBook = mode === 'book'
  const isProspective = achievement.kind === 'prospective'

  useLayoutEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    const opener = document.activeElement
    surface.showModal()

    return () => {
      if (surface.open) surface.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  useLayoutEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    surface.scrollTop = 0
    document.getElementById(titleId)?.focus({ preventScroll: true })
  }, [achievement.id, mode, titleId])

  return (
    <dialog
      className="archive-detail"
      data-mode={mode}
      data-kind={achievement.kind}
      aria-labelledby={titleId}
      ref={surfaceRef}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="archive-detail__chrome">
        <button type="button" className="archive-control archive-control--close" onClick={onClose}>
          <span aria-hidden="true">←</span> {isBook ? 'Fermer le livre' : 'Fermer la fiche'}
        </button>
      </div>
      {isBook ? (
        <ArchiveBook
          key={achievement.id}
          achievement={achievement}
          titleId={titleId}
          restored={restored}
          onRestore={onRestore}
          onSelectRelated={onSelectRelated}
          relatedCatalogue={relatedCatalogue}
          allowImmersive={allowImmersive}
        />
      ) : (
        <article className="archive-card">
          <p className="archive-tag">{archiveClassification(achievement)} · {achievement.year}</p>
          <p className="archive-meta">
            {achievement.countries.map(countryName).join(', ')}
            {' · '}{categoryLabels[achievement.category]}
            {achievement.lepine && ` · ${interfaceLabels.lepine}`}
          </p>
          <h2 id={titleId} tabIndex={-1}>{achievement.title}</h2>

          <section className="archive-card__section">
            <h3>Résumé</h3>
            <p>{achievement.summary}</p>
          </section>
          <section className="archive-card__section">
            <h3>{isProspective ? 'Impact humain envisagé' : 'Impact humain'}</h3>
            <p>{achievement.story.humanImpact}</p>
          </section>
          {restored && achievement.memoryFragment && (
            <p className="archive-card__memory">{achievement.memoryFragment}</p>
          )}

          <div className="archive-card__actions">
            <button type="button" className="archive-control archive-control--outline" onClick={onOpenBook}>
              Ouvrir le livre <span aria-hidden="true">↗</span>
            </button>
            <p className="archive-memory-status" role="status">
              {restored ? 'Souvenir restauré' : 'Souvenir à restaurer'}
            </p>
          </div>
        </article>
      )}
    </dialog>
  )
}
