import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Achievement } from '../src/app/contracts'
import { sampleAchievements } from '../src/app/fixtures'
import { ArchiveBook } from '../src/ui/detail/ArchiveBook'

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const achievement: Achievement = {
  ...sampleAchievements[0],
  memoryFragment: 'Une goutte se détache du filtre.',
  relatedAchievements: ['classe-mobile', 'navette-cotiere', 'archive-inconnue'],
}

function button(label: string) {
  const match = [...host.querySelectorAll('button')].find(({ textContent }) => textContent?.includes(label))
  if (!match) throw new Error(`No button labelled ${label}`)
  return match
}

function chapterTitle() {
  return host.querySelector('.archive-page--reading h3')?.textContent
}

function folio() {
  return host.querySelector('.archive-page__folio span')?.textContent
}

function status() {
  return host.querySelector('.archive-page__restore [role=status]')?.textContent
}

async function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  await act(() => host.querySelector('[role="group"][aria-label="Livre d’archives"]')?.dispatchEvent(event))
  return event
}

interface HarnessProps {
  book?: Achievement
  initiallyRestored?: boolean
  onRestore?: () => void
  onSelectRelated?: (id: string) => void
  relatedCatalogue?: readonly Achievement[]
}

function Harness({
  book = achievement,
  initiallyRestored = false,
  onRestore = vi.fn(),
  onSelectRelated = vi.fn(),
  relatedCatalogue,
}: HarnessProps) {
  const [restored, setRestored] = useState(initiallyRestored)
  return (
    <ArchiveBook
      achievement={book}
      titleId="archive-title"
      restored={restored}
      onRestore={() => {
        onRestore()
        setRestored(true)
      }}
      onSelectRelated={onSelectRelated}
      relatedCatalogue={relatedCatalogue}
    />
  )
}

test('turns the pages with the arrow keys and ignores modified or out-of-range keys', async () => {
  await act(() => root.render(<Harness />))
  expect(host.querySelector('#archive-title')?.textContent).toBe('Atelier de l’eau')
  expect(chapterTitle()).toBe('Le problème')
  expect(folio()).toBe('Chapitre 01 / 04')
  expect(host.querySelector('.archive-page__text')?.textContent).toBe(achievement.story.problem)

  const blocked = await press('ArrowLeft')
  expect(blocked.defaultPrevented).toBe(false)
  expect(chapterTitle()).toBe('Le problème')

  const forward = await press('ArrowRight')
  expect(forward.defaultPrevented).toBe(true)
  expect(chapterTitle()).toBe('La découverte')
  expect(document.activeElement?.textContent).toBe('La découverte')

  for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
    const modified = await press('ArrowRight', { [modifier]: true })
    expect(modified.defaultPrevented, modifier).toBe(false)
    expect(chapterTitle()).toBe('La découverte')
  }

  await press('Enter')
  expect(chapterTitle()).toBe('La découverte')

  const back = await press('ArrowLeft')
  expect(back.defaultPrevented).toBe(true)
  expect(chapterTitle()).toBe('Le problème')

  await press('ArrowRight')
  await press('ArrowRight')
  await press('ArrowRight')
  expect(chapterTitle()).toBe('Le potentiel futur')
  expect(folio()).toBe('Chapitre 04 / 04')
  const end = await press('ArrowRight')
  expect(end.defaultPrevented).toBe(false)
  expect(chapterTitle()).toBe('Le potentiel futur')
})

test('pages with the buttons and jumps between chapters from the table of contents', async () => {
  await act(() => root.render(<Harness />))
  const previous = button('Précédent')
  expect(previous.disabled).toBe(true)

  await act(() => button('Suivant').click())
  expect(chapterTitle()).toBe('La découverte')
  expect(previous.disabled).toBe(false)
  expect(host.querySelector('.archive-page__folio [aria-hidden]')?.textContent).toBe('p. 04')

  await act(() => previous.click())
  expect(chapterTitle()).toBe('Le problème')
  expect(previous.disabled).toBe(true)

  const contents = host.querySelectorAll<HTMLButtonElement>('.archive-chapters button')
  expect([...contents].map(({ textContent }) => textContent)).toEqual([
    '01 Le problème',
    '02 La découverte',
    '03 L’impact humain',
    '04 Le potentiel futur',
  ])
  expect(contents[0].getAttribute('aria-current')).toBe('page')

  await act(() => contents[2].click())
  expect(chapterTitle()).toBe('L’impact humain')
  expect(contents[2].getAttribute('aria-current')).toBe('page')
  expect(contents[0].hasAttribute('aria-current')).toBe(false)
  expect(document.activeElement).toBe(host.querySelector('.archive-page--reading h3'))

  await act(() => contents[2].click())
  expect(chapterTitle()).toBe('L’impact humain')
})

test('restores the memory with the restore button only once', async () => {
  const onRestore = vi.fn()
  await act(() => root.render(<Harness onRestore={onRestore} />))
  expect(status()).toBe('Souvenir à restaurer')
  expect(host.querySelector('.archive-fragment')).toBeNull()
  expect(button('Restaurer le souvenir').getAttribute('aria-disabled')).toBe('false')

  await act(() => button('Restaurer le souvenir').click())
  expect(onRestore).toHaveBeenCalledOnce()
  expect(status()).toBe('Souvenir restauré')
  expect(host.querySelector('.archive-fragment')?.textContent).toBe(achievement.memoryFragment)
  expect(button('Restaurer le souvenir').getAttribute('aria-disabled')).toBe('true')

  await act(() => button('Restaurer le souvenir').click())
  expect(onRestore).toHaveBeenCalledOnce()
})

test('restores the memory by finishing the last chapter', async () => {
  const onRestore = vi.fn()
  await act(() => root.render(<Harness onRestore={onRestore} />))
  await act(() => host.querySelectorAll<HTMLButtonElement>('.archive-chapters button')[3].click())

  const finish = button('Terminer la lecture')
  expect(finish.getAttribute('aria-disabled')).toBe('false')
  await act(() => finish.click())
  expect(onRestore).toHaveBeenCalledOnce()
  expect(finish.textContent).toBe('Lecture terminée')
  expect(finish.getAttribute('aria-disabled')).toBe('true')
  expect(chapterTitle()).toBe('Le potentiel futur')

  await act(() => finish.click())
  expect(onRestore).toHaveBeenCalledOnce()
})

test('keeps an already restored memory without restoring it again', async () => {
  const onRestore = vi.fn()
  const withoutFragment = { ...achievement, memoryFragment: undefined }
  await act(() => root.render(<Harness book={withoutFragment} initiallyRestored onRestore={onRestore} />))
  expect(status()).toBe('Souvenir restauré')
  expect(host.querySelector('.archive-fragment')).toBeNull()
  await act(() => button('Restaurer le souvenir').click())
  expect(onRestore).not.toHaveBeenCalled()
})

test('labels related archives from the catalogue and falls back to their identifiers', async () => {
  const onSelectRelated = vi.fn()
  await act(() => root.render(<Harness onSelectRelated={onSelectRelated} relatedCatalogue={sampleAchievements} />))

  const links = host.querySelectorAll<HTMLButtonElement>('.archive-related__link')
  expect(host.querySelector('.archive-related h3')?.textContent).toBe('Expositions liées')
  expect([...links].map(({ textContent }) => textContent)).toEqual([
    'Classe mobile→',
    'Navette côtière autonomeScénario prospectif→',
    'archive-inconnue→',
  ])
  expect(links[0].dataset.kind).toBe('historical')
  expect(links[1].dataset.kind).toBe('prospective')
  expect(links[2].dataset.kind).toBeUndefined()

  await act(() => links[1].click())
  expect(onSelectRelated).toHaveBeenCalledWith('navette-cotiere')
  await act(() => links[2].click())
  expect(onSelectRelated).toHaveBeenLastCalledWith('archive-inconnue')
})

test('uses identifiers when no catalogue is given and hides an empty related list', async () => {
  await act(() => root.render(<Harness />))
  expect([...host.querySelectorAll('.archive-related__link span:first-child')].map(({ textContent }) => textContent))
    .toEqual(['classe-mobile', 'navette-cotiere', 'archive-inconnue'])

  await act(() => root.render(<Harness book={{ ...achievement, id: 'sans-lien', relatedAchievements: [] }} />))
  expect(host.querySelector('.archive-related')).toBeNull()
})

test('replaces a broken plate with its description and shows the credit', async () => {
  await act(() => root.render(<Harness />))
  expect(host.querySelector('figcaption')?.textContent).toBe('Équipe Amadeus · CC0-1.0')
  const image = host.querySelector('img')
  expect(image?.getAttribute('alt')).toBe('Image de test')

  await act(() => image?.dispatchEvent(new Event('error')))
  expect(host.querySelector('img')).toBeNull()
  const fallback = host.querySelector('.archive-plate__fallback')
  expect(fallback?.getAttribute('role')).toBe('img')
  expect(fallback?.getAttribute('aria-label')).toBe('Image de test')
  expect(fallback?.textContent).toBe('Image de test')

  const replaced = { ...achievement, image: { ...achievement.image, src: 'data:image/png;base64,AAAA' } }
  await act(() => root.render(<Harness book={replaced} />))
  expect(host.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,AAAA')
})

test('numbers the sources as new-tab links and omits the list when there are none', async () => {
  await act(() => root.render(<Harness />))
  const links = host.querySelectorAll<HTMLAnchorElement>('.archive-sources a')
  expect(host.querySelector('.archive-sources h4')?.textContent).toBe('Sources')
  expect([...links].map(({ href }) => href)).toEqual(['https://source-a.example/', 'https://source-b.example/'])
  expect(links[1].textContent).toBe('[02] Source fictive B (nouvel onglet) ↗')
  expect(links[0].target).toBe('_blank')
  expect(links[0].rel).toBe('noreferrer')

  await act(() => root.render(<Harness book={{ ...achievement, sources: [] }} />))
  expect(host.querySelector('.archive-sources')).toBeNull()
})

test('marks prospective books with their classification', async () => {
  const prospective = sampleAchievements.find(({ kind }) => kind === 'prospective')!
  await act(() => root.render(<Harness book={prospective} />))
  expect(host.querySelector('.archive-tag')?.textContent).toBe(`Scénario prospectif · ${prospective.year}`)
})
