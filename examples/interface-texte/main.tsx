import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { RenderMode } from '../../src/app/contracts'
import { sampleAchievements } from '../../src/app/fixtures'
import { progressFor } from '../../src/store/progress'
import { ExhibitionList, exhibitionListContentId } from '../../src/ui/components/ExhibitionList'
import { MuseumControls } from '../../src/ui/components/MuseumControls'
import { SkipLink } from '../../src/ui/components/SkipLink'
import './preview.css'

function InterfacePreview() {
  const [mode, setMode] = useState<RenderMode>('text')
  const [restoredIds, setRestoredIds] = useState<readonly string[]>([sampleAchievements[0].id])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [returned, setReturned] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const selected = sampleAchievements.find(({ id }) => id === selectedId)
  const restored = selectedId !== null && restoredIds.includes(selectedId)

  useEffect(() => {
    const element = dialog.current
    if (selectedId && element && !element.open) element.showModal()
  }, [selectedId])

  return (
    <div className="interface-preview">
      <SkipLink target={exhibitionListContentId} />
      <header>
        <div className="preview-brand">
          <p>Archives de l’humanité <span>2006–2046</span></p>
          <p>Fiches fictives</p>
        </div>
        <MuseumControls
          mode={mode}
          progress={progressFor(sampleAchievements.map(({ id }) => id), restoredIds)}
          roomProgress={null}
          canReturn={!returned}
          onModeChange={setMode}
          onReturn={() => setReturned(true)}
          onResetProgress={() => {
            if (window.confirm('Effacer tous les souvenirs restaurés ?')) setRestoredIds([])
          }}
        />
      </header>

      {returned ? (
        <main className="preview-ending" id={exhibitionListContentId} tabIndex={-1}>
          <h1>Retour en 2026</h1>
          <button className="museum-action museum-action--primary" onClick={() => setReturned(false)} type="button">
            Retour aux expositions
          </button>
        </main>
      ) : (
        <ExhibitionList achievements={sampleAchievements} onSelect={setSelectedId} />
      )}

      <dialog className="preview-dialog" ref={dialog} aria-labelledby="titre-fiche-demo" onClose={() => setSelectedId(null)}>
        <form method="dialog">
          <button className="museum-action" type="submit">Fermer</button>
        </form>
        <h2 id="titre-fiche-demo">{selected?.title}</h2>
        <p>{selected?.summary}</p>
        {selected && (
          <button
            className="museum-action museum-action--primary"
            type="button"
            aria-pressed={restored}
            onClick={() => {
              setRestoredIds((ids) => ids.includes(selected.id) ? ids : [...ids, selected.id])
            }}
          >
            {restored ? 'Souvenir restauré' : 'Restaurer le souvenir'}
          </button>
        )}
      </dialog>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<InterfacePreview />)
