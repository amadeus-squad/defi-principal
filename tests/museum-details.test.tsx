import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Achievement, DetailMode } from '../src/app/contracts'
import { sampleAchievements } from '../src/app/fixtures'
import { Ending } from '../src/scenes/end/Ending'
import { MuseumDetails } from '../src/ui/detail/MuseumDetails'
import { RestoredMemories } from '../src/ui/detail/RestoredMemories'

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  // JSDOM exposes the dialog element without its modal methods.
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  vi.unstubAllGlobals()
})

async function click(label: string) {
  const button = [...host.querySelectorAll('button')].find((item) => item.textContent?.includes(label))
  expect(button, label).toBeDefined()
  await act(() => button?.click())
}

test('opens the book, restores after the final chapter and returns focus on Escape', async () => {
  const restore = vi.fn()

  function Harness() {
    const [mode, setMode] = useState<DetailMode | null>(null)
    const [restored, setRestored] = useState(false)
    return (
      <>
        <button id="trigger" onClick={() => setMode('card')}>Ouvrir l’exposition</button>
        {mode && (
          <MuseumDetails
            achievement={sampleAchievements[0]}
            mode={mode}
            restored={restored}
            onOpenBook={() => setMode('book')}
            onClose={() => setMode(null)}
            onRestore={() => {
              restore()
              setRestored(true)
            }}
            onSelectRelated={vi.fn()}
            relatedCatalogue={sampleAchievements}
          />
        )}
      </>
    )
  }

  await act(() => root.render(<Harness />))
  const trigger = host.querySelector<HTMLElement>('#trigger')
  trigger?.focus()
  await click('Ouvrir l’exposition')
  expect(host.querySelector('dialog')?.open).toBe(true)
  expect(document.activeElement?.textContent).toBe('Atelier de l’eau')

  await click('Ouvrir le livre')
  expect(host.querySelector('dialog')?.getAttribute('data-mode')).toBe('book')
  expect(host.querySelector('a')?.href).toBe('https://source-a.example/')
  expect(host.textContent).toContain('Classe mobile')
  await click('Suivant')
  expect(document.activeElement?.textContent).toBe('La découverte')
  await click('Le potentiel futur')
  expect(document.activeElement?.textContent).toBe('Le potentiel futur')
  await click('Terminer la lecture')
  expect(host.querySelector('[role=status]')?.textContent).toBe('Souvenir restauré')
  await click('Restaurer le souvenir')
  expect(restore).toHaveBeenCalledOnce()

  const cancel = new Event('cancel', { cancelable: true, bubbles: true })
  await act(() => host.querySelector('dialog')?.dispatchEvent(cancel))
  expect(cancel.defaultPrevented).toBe(true)
  expect(host.querySelector('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
})

test('shows prospective labels, calls the related archive action and lists restored memories', async () => {
  const prospective = sampleAchievements.find(({ kind }) => kind === 'prospective')!
  const onSelectRelated = vi.fn()
  const onRestore = vi.fn()

  await act(() => root.render(
    <>
      <RestoredMemories achievements={sampleAchievements} restoredIds={[prospective.id]} />
      <MuseumDetails
        achievement={prospective}
        mode="book"
        restored={false}
        onOpenBook={vi.fn()}
        onClose={vi.fn()}
        onRestore={onRestore}
        onSelectRelated={onSelectRelated}
        relatedCatalogue={sampleAchievements}
      />
    </>,
  ))

  expect(host.querySelector('dialog .archive-tag')?.textContent).toContain('Scénario prospectif')
  expect(host.querySelector('.restored-memories li')?.textContent).toContain(prospective.title)
  await click('Restaurer le souvenir')
  expect(onRestore).toHaveBeenCalledOnce()
  await click('Atelier de l’eau')
  expect(onSelectRelated).toHaveBeenCalledWith(sampleAchievements[0].id)
})

test('completes the return through the shared callback and presents the team', async () => {
  const onReturnComplete = vi.fn()
  const team = [{ name: 'Camille', role: 'Édition' }]
  await act(() => root.render(<Ending mode="text" returning onReturnComplete={onReturnComplete} team={team} />))
  expect(document.activeElement?.textContent).toBe('Retour vers 2026')
  await click('Arriver en 2026')
  expect(onReturnComplete).toHaveBeenCalledOnce()

  await act(() => root.render(<Ending mode="text" returning={false} onReturnComplete={onReturnComplete} team={team} />))
  expect(document.activeElement?.textContent).toBe('Bienvenue en 2026')
  expect(host.textContent).toContain('Camille')
  expect(host.textContent).toContain('Édition')
})

test('describes a restored Lépine card and skips focus restoration when the opener is gone', async () => {
  const opener = document.createElement('button')
  document.body.append(opener)
  opener.focus()
  const achievement = { ...sampleAchievements[2], lepine: true, memoryFragment: 'Un signal revient de l’orbite.' }
  const details = (restored: boolean, current: Achievement = achievement) => (
    <MuseumDetails
      achievement={current}
      mode="card"
      restored={restored}
      onOpenBook={vi.fn()}
      onClose={vi.fn()}
      onRestore={vi.fn()}
      onSelectRelated={vi.fn()}
    />
  )

  await act(() => root.render(details(true)))
  expect(host.querySelector('.archive-meta')?.textContent).toBe('Japon · Espace · Concours Lépine')
  expect(host.querySelector('.archive-card__memory')?.textContent).toBe('Un signal revient de l’orbite.')
  expect(host.querySelector('.archive-memory-status')?.textContent).toBe('Souvenir restauré')

  await act(() => root.render(details(true, { ...achievement, memoryFragment: undefined })))
  expect(host.querySelector('.archive-card__memory')).toBeNull()

  await act(() => root.render(details(false)))
  expect(host.querySelector('.archive-card__memory')).toBeNull()
  expect(host.querySelector('.archive-memory-status')?.textContent).toBe('Souvenir à restaurer')

  host.querySelector('dialog')!.open = false
  opener.remove()
  await act(() => root.render(<p>Musée</p>))
  expect(host.querySelector('dialog')).toBeNull()
  expect(document.activeElement).not.toBe(opener)
})
