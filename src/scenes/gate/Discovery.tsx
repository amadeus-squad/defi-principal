import { useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import '../../navigation/navigation.css'
import './gate.css'

const fragments = [
  { title: 'Un jardin sur les toits', text: 'Des habitants transforment des toits en jardins partagés.' },
  { title: 'Un atelier itinérant', text: 'Des outils prêtés d’un village à l’autre prolongent la vie des objets.' },
  { title: 'Une serre en orbite', text: 'Une serre cultive des légumes en orbite. Sur le registre, une date apparaît : 2040.', prospective: true },
] as const

export function Discovery({
  mode,
  revealing,
  onStartRevelation,
  onRevealFuture,
  onSkip,
}: ComponentProps<MuseumScreens['Discovery']>) {
  const [index, setIndex] = useState(0)
  const fragment = fragments[index]

  return (
    <main className="museum-nav museum-discovery" data-mode={mode}>
      <div className="museum-nav__frame museum-discovery__frame">
        <NavigationHeading title={revealing ? 'Coordonnées temporelles identifiées' : 'Fragments d’archives'} />
        {revealing ? (
          <div className="museum-discovery__fragment">
            <p className="museum-discovery__year">2046</p>
            <button type="button" className="museum-nav__action" onClick={onRevealFuture}>
              Accéder aux archives <span aria-hidden="true">→</span>
            </button>
          </div>
        ) : (
          <div className="museum-discovery__fragment">
            <div aria-live="polite" aria-atomic="true">
              <p className="museum-nav__metadata">Fragment {index + 1} sur {fragments.length}</p>
              <h2>{fragment.title}</h2>
              {'prospective' in fragment && <p className="museum-nav__status">Scénario prospectif</p>}
              <p>{fragment.text}</p>
            </div>
            <div className="museum-discovery__actions">
              {index < fragments.length - 1 ? (
                <button type="button" className="museum-nav__action" onClick={() => setIndex(index + 1)}>
                  Fragment suivant <span aria-hidden="true">→</span>
                </button>
              ) : (
                <button type="button" className="museum-nav__action" onClick={onStartRevelation}>
                  Identifier l’époque <span aria-hidden="true">→</span>
                </button>
              )}
              <button type="button" className="museum-nav__secondary" onClick={onSkip}>
                Passer l’introduction
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
