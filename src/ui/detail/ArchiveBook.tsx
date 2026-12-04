import { useLayoutEffect, useRef, useState } from 'react'
import type { Achievement } from '../../app/contracts'
import { interfaceLabels } from '../../i18n/fr/interface'
import { Book } from '../../scenes/book/Book'
import { archiveClassification } from './archiveLabels'
import type { RelatedArchive } from './archiveLabels'

const chapters = [
  { key: 'problem', name: 'Le problème' },
  { key: 'discovery', name: 'La découverte' },
  { key: 'humanImpact', name: 'L’impact humain' },
  { key: 'futurePotential', name: 'Le potentiel futur' },
] as const

const number = (value: number) => String(value).padStart(2, '0')

interface BookProps {
  achievement: Achievement
  titleId: string
  restored: boolean
  onRestore(): void
  onSelectRelated(id: string): void
  relatedCatalogue?: readonly RelatedArchive[]
  allowImmersive?: boolean
}

export function ArchiveBook({
  achievement,
  titleId,
  restored,
  onRestore,
  onSelectRelated,
  relatedCatalogue,
  allowImmersive,
}: BookProps) {
  const [page, setPage] = useState(0)
  const [failedSource, setFailedSource] = useState<string | null>(null)
  const [failedDetail, setFailedDetail] = useState<string | null>(null)
  const [immersive, setImmersive] = useState(false)
  const chapterHeading = useRef<HTMLHeadingElement>(null)
  const previousPage = useRef(page)
  const chapter = chapters[page]
  const last = page === chapters.length - 1
  const first = page === 0

  useLayoutEffect(() => {
    if (previousPage.current !== page) chapterHeading.current?.focus()
    previousPage.current = page
  }, [page])

  function restore() {
    if (!restored) onRestore()
  }

  return (
    <div
      className="archive-book"
      role="group"
      aria-label="Livre d’archives"
      onKeyDown={(event) => {
        if (immersive) return
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        if (event.key === 'ArrowLeft' && !first) {
          event.preventDefault()
          setPage(page - 1)
        }
        if (event.key === 'ArrowRight' && !last) {
          event.preventDefault()
          setPage(page + 1)
        }
      }}
    >
      <div className="archive-book__spread">
        <article className="archive-page archive-page--identity">
          <p className="archive-tag">{archiveClassification(achievement)} · {achievement.year}</p>
          <h2 id={titleId} tabIndex={-1}>{achievement.title}</h2>
          {allowImmersive && typeof WebGL2RenderingContext !== 'undefined' && (
            <button type="button" className="archive-control" onClick={() => setImmersive(true)}>
              Feuilleter en 3D
            </button>
          )}
          {immersive && <Book achievement={achievement} onClose={() => setImmersive(false)} />}
          <figure className="archive-plate">
            {failedSource === achievement.image.src ? (
              <div className="archive-plate__fallback" role="img" aria-label={achievement.image.alt}>
                {achievement.image.alt}
              </div>
            ) : (
              <img
                src={achievement.image.src}
                alt={achievement.image.alt}
                onError={() => setFailedSource(achievement.image.src)}
              />
            )}
            <figcaption>
              {achievement.image.credit} · {achievement.image.license}
            </figcaption>
          </figure>
          {achievement.image.detailSrc && (
            <figure className="archive-plate archive-plate--detail">
              {failedDetail === achievement.image.detailSrc ? (
                <div className="archive-plate__fallback" role="img" aria-label={`${achievement.image.alt} — détail`}>
                  {achievement.image.alt}
                </div>
              ) : (
                <img
                  src={achievement.image.detailSrc}
                  alt={`${achievement.image.alt} — détail`}
                  onError={() => setFailedDetail(achievement.image.detailSrc ?? null)}
                />
              )}
              <figcaption>Détail · {achievement.image.credit}</figcaption>
            </figure>
          )}

          {achievement.relatedAchievements.length > 0 && (
            <section className="archive-related">
              <h3>Expositions liées</h3>
              <ul role="list">
                {achievement.relatedAchievements.map((id) => {
                  const related = relatedCatalogue?.find((item) => item.id === id)
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className="archive-control archive-related__link"
                        data-kind={related?.kind}
                        onClick={() => onSelectRelated(id)}
                      >
                        <span>
                          {related?.title ?? id}
                          {related?.kind === 'prospective' && <small>{interfaceLabels.prospective}</small>}
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </article>

        <article className="archive-page archive-page--reading">
          <p className="archive-page__folio">
            <span>Chapitre {number(page + 1)} / {number(chapters.length)}</span>
            <span aria-hidden="true">p. {number(page * 2 + 2)}</span>
          </p>
          <h3 ref={chapterHeading} tabIndex={-1}>{chapter.name}</h3>
          <p className="archive-page__text">{achievement.story[chapter.key]}</p>

          <div className="archive-page__notes">
            {achievement.sources.length > 0 && (
              <section className="archive-sources">
                <h4>Sources</h4>
                <ul role="list">
                  {achievement.sources.map(({ label, url }, index) => (
                    <li key={`${label}-${url}`}>
                      <a href={url} target="_blank" rel="noreferrer">
                        <span aria-hidden="true">[{number(index + 1)}] </span>{label}
                        <span className="archive-sr-only"> (nouvel onglet)</span>
                        <span aria-hidden="true"> ↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="archive-page__restore">
              <button
                type="button"
                className="archive-control archive-control--restore"
                aria-disabled={restored}
                onClick={restore}
              >
                Restaurer le souvenir
              </button>
              <p className="archive-memory-status" role="status">
                {restored ? 'Souvenir restauré' : 'Souvenir à restaurer'}
              </p>
              {restored && achievement.memoryFragment && <p className="archive-fragment">{achievement.memoryFragment}</p>}
            </div>
          </div>

          <nav className="archive-page__navigation" aria-label="Pagination">
            <button
              type="button"
              className="archive-control"
              disabled={first}
              onClick={() => setPage(page - 1)}
            >
              ← Précédent
            </button>
            <button
              type="button"
              className="archive-control"
              aria-disabled={last && restored}
              onClick={() => last ? restore() : setPage(page + 1)}
            >
              {last ? (restored ? 'Lecture terminée' : 'Terminer la lecture') : 'Suivant →'}
            </button>
          </nav>
        </article>
      </div>

      <nav className="archive-chapters" aria-label="Chapitres du livre">
        <ol role="list">
          {chapters.map(({ key, name }, index) => (
            <li key={key}>
              <button
                className="archive-control"
                type="button"
                aria-current={index === page ? 'page' : undefined}
                onClick={() => setPage(index)}
              >
                <span aria-hidden="true">{number(index + 1)}</span> {name}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}
