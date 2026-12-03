import { createRoot } from 'react-dom/client'
import { useStore } from 'zustand'
import type { Achievement } from '../../src/app/contracts'
import { sampleAchievements } from '../../src/app/fixtures'
import { Ending } from '../../src/scenes/end/Ending'
import { createMuseumStore } from '../../src/store/museumStore'
import { MuseumDetails } from '../../src/ui/detail/MuseumDetails'
import { RestoredMemories } from '../../src/ui/detail/RestoredMemories'
import { archiveClassification } from '../../src/ui/detail/archiveLabels'
import './preview.css'

const plate = {
  src: new URL('./atelier-eau.webp', import.meta.url).href,
  alt: 'Colonne de filtration en verre et sable sur un support en laiton',
  credit: 'Illustration générée par IA',
  license: 'Visuel de démonstration',
}

const achievements: readonly Achievement[] = sampleAchievements.map((achievement) => (
  achievement.id === 'atelier-eau' ? {
    ...achievement,
    summary: 'Un atelier de quartier rend visibles les étapes de la filtration grâce à une colonne de verre réalisée pour l’exposition.',
    story: {
      problem: 'L’eau circule dans des installations que les habitants ne voient presque jamais. Les animateurs de l’atelier cherchent un objet simple pour ouvrir une discussion sur sa provenance et son traitement.',
      discovery: 'En 2012, l’équipe assemble une colonne transparente sur un support de laiton. On observe l’eau traverser séparément le gravier, le sable et le tissu, puis on compare les échantillons à contre-jour.',
      humanImpact: 'La maquette devient un support de cours. Les élèves notent ce qu’ils voient, comparent leurs hypothèses et apprennent à distinguer la clarté de l’eau de sa potabilité.',
      futurePotential: 'Un format transportable pourrait rejoindre d’autres bibliothèques et ateliers. Chacun pourrait partager ses observations dans un carnet commun.',
    },
    image: plate,
    memoryFragment: 'Une goutte se détache du filtre. Quelqu’un approche la lampe pour que tout le monde puisse la voir.',
    relatedAchievements: ['classe-mobile', 'navette-cotiere'],
  } : achievement
))

const team = [
  { name: 'Camille', role: 'Édition' },
  { name: 'Noa', role: 'Interface et accessibilité' },
  { name: 'Sacha', role: 'Développement' },
]

const store = createMuseumStore(achievements, window.sessionStorage)
store.getState().visitArchive()

function Preview() {
  const state = useStore(store)
  const selected = achievements.find(({ id }) => id === state.selectedId)
  const in2026 = state.phase === 'returning' || state.phase === 'present'

  return (
    <div className="folio-preview">
      <header className="folio-preview__header">
        <p>Archives de l’humanité <span>2006–2046</span></p>
        <p>Fiches fictives · {state.restoredIds.length} / {achievements.length} souvenirs</p>
        {!in2026 && <button type="button" onClick={state.returnToPresent}>Revenir en 2026 <span aria-hidden="true">↗</span></button>}
      </header>

      {in2026 ? (
        <Ending
          mode={state.prefs.renderMode}
          returning={state.phase === 'returning'}
          onReturnComplete={state.finishReturn}
          team={team}
        />
      ) : (
        <main className="folio-preview__room">
          <div className="folio-preview__object">
            <div className="folio-preview__orbit" aria-hidden="true" />
            <button type="button" onClick={() => state.selectAchievement(achievements[0].id)}>
              <img src={plate.src} alt={plate.alt} />
              <span>{achievements[0].year} · {achievements[0].title} <span aria-hidden="true">↗</span></span>
            </button>
          </div>

          <section className="folio-preview__selection">
            <h1>Expositions</h1>
            <ul role="list">
              {achievements.slice(1).map((item) => (
                <li key={item.id} data-kind={item.kind}>
                  <button type="button" onClick={() => state.selectAchievement(item.id)}>
                    <span>{item.title}</span>
                    <small>{item.year} · {archiveClassification(item)}</small>
                  </button>
                </li>
              ))}
            </ul>
            <RestoredMemories achievements={achievements} restoredIds={state.restoredIds} />
          </section>
        </main>
      )}

      {selected && state.detailMode && (
        <MuseumDetails
          achievement={selected}
          mode={state.detailMode}
          restored={state.restoredIds.includes(selected.id)}
          relatedCatalogue={achievements}
          onOpenBook={() => state.openBook(selected.id)}
          onClose={state.closeDetail}
          onRestore={() => state.restoreMemory(selected.id)}
          onSelectRelated={state.selectAchievement}
        />
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Preview />)
