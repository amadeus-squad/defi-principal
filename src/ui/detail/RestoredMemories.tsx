import { useId } from 'react'
import type { Achievement } from '../../app/contracts'
import { archiveClassification } from './archiveLabels'
import './restored-memories.css'

interface RestoredMemoriesProps {
  achievements: readonly Achievement[]
  restoredIds: readonly string[]
}

export function RestoredMemories({ achievements, restoredIds }: RestoredMemoriesProps) {
  const headingId = useId()
  const restored = new Set(restoredIds)
  const memories = achievements.filter(({ id }) => restored.has(id))

  return (
    <section className="restored-memories" aria-labelledby={headingId}>
      <h2 id={headingId}>Souvenirs restaurés</h2>
      {memories.length === 0 ? (
        <p>Aucun souvenir restauré pour le moment.</p>
      ) : (
        <ul role="list">
          {memories.map((achievement) => (
            <li key={achievement.id} data-kind={achievement.kind}>
              <p>{achievement.title}</p>
              <small>{archiveClassification(achievement)} · {achievement.year}</small>
              {achievement.memoryFragment && <p className="restored-memories__fragment">{achievement.memoryFragment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
