import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { BrowserRouter, MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { sampleAchievements } from '../src/app/fixtures'
import { MuseumRouter } from '../src/app/MuseumRouter'
import type { MuseumCatalogue, MuseumScreens } from '../src/app/screens'
import { createMuseumStore } from '../src/store/museumStore'

const catalogue: MuseumCatalogue = {
  achievements: sampleAchievements,
  getGroup({ kind, value }) {
    return sampleAchievements.filter((achievement) => {
      if (kind === 'annee') return String(achievement.year) === value
      if (kind === 'pays') return achievement.countries.includes(value)
      return achievement.category === value
    })
  },
}

const screens: MuseumScreens = {
  Landing: ({ onExplore }) => <button onClick={onExplore}>Explorer</button>,
  Gate: ({ onExplore }) => <button onClick={onExplore}>Explorer le portail</button>,
  Discovery: ({ revealing, onStartRevelation, onRevealFuture, onSkip }) => (
    <>
      <button onClick={onStartRevelation}>Découvrir</button>
      {revealing && <button onClick={onRevealFuture}>Révéler 2046</button>}
      <button onClick={onSkip}>Passer l’introduction</button>
    </>
  ),
  Map: ({ kind, onOpenGroup }) => (
    <>
      <h1>Carte {kind}</h1>
      <button onClick={() => onOpenGroup('2012')}>2012</button>
      <button onClick={() => onOpenGroup('2006')}>2006</button>
    </>
  ),
  Room: ({ filter, achievements, onSelect }) => (
    <>
      <h1>Salle {filter.value}</h1>
      {achievements.map(({ id, title }) => (
        <button key={id} onClick={() => onSelect(id)}>{title}</button>
      ))}
    </>
  ),
  List: ({ achievements, onSelect }) => (
    <>
      <h1>Liste de {achievements.length} expositions</h1>
      {achievements.map(({ id, title }) => (
        <button key={id} onClick={() => onSelect(id)}>{title}</button>
      ))}
    </>
  ),
  Ending: ({ returning, onReturnComplete }) => returning
    ? <button onClick={onReturnComplete}>Terminer le retour</button>
    : <h1>Retour en 2026</h1>,
  Controls: ({ progress, roomProgress, canReturn, onModeChange, onReturn, onResetProgress }) => (
    <>
      <p>{progress.restored}/{progress.total} souvenirs</p>
      {roomProgress && <p>{roomProgress.restored}/{roomProgress.total} dans la salle</p>}
      <button onClick={() => onModeChange('text')}>Mode texte</button>
      {canReturn && <button onClick={onReturn}>Revenir en 2026</button>}
      <button onClick={onResetProgress}>Effacer les souvenirs</button>
    </>
  ),
  Details: ({ achievement, mode, restored, onOpenBook, onRestore, onClose, onSelectRelated }) => (
    <>
      <p>Détail {achievement.title}</p>
      {mode === 'card' && <button onClick={onOpenBook}>Lire le livre</button>}
      {mode === 'book' && !restored && <button onClick={onRestore}>Restaurer</button>}
      <button onClick={() => onSelectRelated(sampleAchievements[1].id)}>Exposition liée</button>
      <button onClick={onClose}>Fermer le détail</button>
    </>
  ),
}

let root: Root
let host: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function click(label: string) {
  const button = [...host.querySelectorAll('button')].find((node) => node.textContent === label)
  expect(button, `button ${label}`).toBeDefined()
  await act(() => button!.click())
}

function BrowserBack() {
  const navigate = useNavigate()
  return <button onClick={() => void navigate(-1)}>Retour navigateur</button>
}

test('walks through the narrative, ignores empty groups and restores progress', async () => {
  const store = createMuseumStore(sampleAchievements)
  await act(() => root.render(
    <MemoryRouter>
      <MuseumRouter catalogue={catalogue} screens={screens} store={store} />
      <BrowserBack />
    </MemoryRouter>,
  ))

  await click('Explorer')
  await click('Explorer le portail')
  await click('Découvrir')
  expect(store.getState().phase).toBe('revelation')
  await click('Révéler 2046')
  await click('2006')
  expect(host.querySelector('h1')?.textContent).toBe('Carte annee')
  await click('2012')
  expect(host.querySelector('h1')?.textContent).toBe('Salle 2012')
  await click('Atelier de l’eau')
  await click('Lire le livre')
  await click('Restaurer')
  expect(host.textContent).toContain('1/6 souvenirs')
  expect(host.textContent).toContain('1/2 dans la salle')
  await click('Retour navigateur')
  expect(host.querySelector('h1')?.textContent).toBe('Carte annee')
  await click('Revenir en 2026')
  await click('Terminer le retour')
  expect(host.querySelector('h1')?.textContent).toBe('Retour en 2026')
})

test('opens a room from the browser URL and reloads its saved memories and mode', async () => {
  window.history.replaceState(null, '', '/salle/pays/FR')
  const store = createMuseumStore(sampleAchievements)
  function renderVisit(session: ReturnType<typeof createMuseumStore>) {
    return act(() => root.render(
      <BrowserRouter>
        <MuseumRouter catalogue={catalogue} screens={screens} store={session} />
      </BrowserRouter>,
    ))
  }

  await renderVisit(store)
  expect(host.querySelector('h1')?.textContent).toBe('Salle FR')
  await click('Atelier de l’eau')
  await click('Lire le livre')
  await click('Restaurer')
  await click('Mode texte')
  expect(host.querySelector('h1')?.textContent).toBe('Liste de 2 expositions')

  await act(() => root.unmount())
  root = createRoot(host)
  await renderVisit(createMuseumStore(sampleAchievements))
  expect(host.querySelector('h1')?.textContent).toBe('Liste de 2 expositions')
  expect(host.textContent).toContain('1/2 dans la salle')

  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await click('Effacer les souvenirs')
  expect(host.textContent).toContain('1/2 dans la salle')
  await click('Effacer les souvenirs')
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(host.textContent).toContain('0/2 dans la salle')
})

test.each([
  ['/salle/pays/XX', 'Carte pays'],
  ['/salle/inconnu/test', 'Carte annee'],
  ['/fin', 'Carte annee'],
  ['/carte/inconnu', 'Carte annee'],
])('redirects %s to an available map', async (path, heading) => {
  await act(() => root.render(
    <MemoryRouter initialEntries={[path]}>
      <MuseumRouter
        catalogue={catalogue}
        screens={screens}
        store={createMuseumStore(sampleAchievements)}
      />
    </MemoryRouter>,
  ))

  expect(host.querySelector('h1')?.textContent).toBe(heading)
})

test('opens the accessible catalogue and switches and closes exhibition details', async () => {
  const store = createMuseumStore(sampleAchievements)
  await act(() => root.render(
    <MemoryRouter initialEntries={['/liste']}>
      <MuseumRouter catalogue={catalogue} screens={screens} store={store} />
    </MemoryRouter>,
  ))

  expect(host.querySelector('h1')?.textContent).toBe('Liste de 6 expositions')
  await click(sampleAchievements[0].title)
  expect(host.textContent).toContain(`Détail ${sampleAchievements[0].title}`)
  await click('Exposition liée')
  expect(host.textContent).toContain(`Détail ${sampleAchievements[1].title}`)
  await click('Fermer le détail')
  expect(host.textContent).not.toContain('Détail ')
  expect(store.getState().selectedId).toBeNull()
})

test('resumes the return from saved browser history after reloading the ending', async () => {
  window.history.replaceState({ usr: { amadeusReturn: true } }, '', '/fin')
  const store = createMuseumStore(sampleAchievements)
  await act(() => root.render(
    <BrowserRouter>
      <MuseumRouter catalogue={catalogue} screens={screens} store={store} />
    </BrowserRouter>,
  ))

  expect(store.getState().phase).toBe('returning')
  await click('Terminer le retour')
  expect(host.querySelector('h1')?.textContent).toBe('Retour en 2026')
})
