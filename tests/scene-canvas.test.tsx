import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Discovery } from '../src/scenes/gate/Discovery'
import { Gate } from '../src/scenes/gate/Gate'
import { SceneCanvas } from '../src/scenes/gate/SceneCanvas'
import { gateEntry } from '../src/scenes/gate/gateEntry'

const scenes = vi.hoisted(() => ({
  enter: vi.fn(),
  dispose: vi.fn(),
  mountScene: vi.fn(),
}))

vi.mock('../src/cosette/JourneyModel', () => ({ default: () => <canvas data-cosette-model /> }))
vi.mock('../src/scenes/gate/portalScene', () => ({ mountScene: scenes.mountScene }))
vi.mock('../src/scenes/gate/revealScene', () => ({ mountScene: scenes.mountScene }))

let host: HTMLDivElement
let root: Root

function deferred() {
  let resolve!: (module: { mountScene: typeof scenes.mountScene }) => void
  let reject!: (error: Error) => void
  const promise = new Promise<{ mountScene: typeof scenes.mountScene }>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject, load: vi.fn(() => promise) }
}

function reducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (media: string) => ({ media, matches }))
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebGL2RenderingContext', class {})
  scenes.mountScene.mockImplementation(() => ({ enter: scenes.enter, dispose: scenes.dispose }))
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test('without WebGL 2 the scene keeps its fallback and never loads', async () => {
  vi.stubGlobal('WebGL2RenderingContext', undefined)
  const load = vi.fn()
  await act(() => root.render(<SceneCanvas className="scene" interactive load={load} />))

  const scene = host.querySelector('.scene')!
  expect(scene.getAttribute('aria-hidden')).toBe('true')
  expect(load).not.toHaveBeenCalled()
})

test('the loaded scene mounts in its host, enters on request and is disposed on unmount', async () => {
  const scene = deferred()
  await act(() => root.render(<SceneCanvas className="scene" interactive={false} load={scene.load} />))
  await act(async () => scene.resolve({ mountScene: scenes.mountScene }))

  expect(scenes.mountScene).toHaveBeenCalledWith(host.querySelector('.scene'), false, { onCardSelect: undefined })
  expect(scenes.enter).not.toHaveBeenCalled()

  await act(() => root.render(<SceneCanvas className="scene" interactive={false} load={scene.load} enterAt={42} />))
  expect(scenes.enter).toHaveBeenCalledWith(42)

  await act(() => root.render(null))
  expect(scenes.dispose).toHaveBeenCalledOnce()
})

test('an entrance requested while loading starts once the scene mounts', async () => {
  const scene = deferred()
  await act(() => root.render(<SceneCanvas className="scene" interactive load={scene.load} />))
  await act(() => root.render(<SceneCanvas className="scene" interactive load={scene.load} enterAt={7} />))
  expect(scenes.enter).not.toHaveBeenCalled()

  await act(async () => scene.resolve({ mountScene: scenes.mountScene }))
  expect(scenes.enter).toHaveBeenCalledWith(7)
})

test('a scene that cannot mount leaves nothing to enter or dispose', async () => {
  scenes.mountScene.mockReturnValue(undefined)
  const scene = deferred()
  await act(() => root.render(<SceneCanvas className="scene" interactive load={scene.load} enterAt={3} />))
  await act(async () => scene.resolve({ mountScene: scenes.mountScene }))
  await act(() => root.render(null))

  expect(scenes.mountScene).toHaveBeenCalledOnce()
  expect(scenes.enter).not.toHaveBeenCalled()
  expect(scenes.dispose).not.toHaveBeenCalled()
})

test('a failed load keeps the fallback without throwing', async () => {
  const scene = deferred()
  await act(() => root.render(<SceneCanvas className="scene" interactive load={scene.load} />))
  await act(async () => scene.reject(new Error('WebGL unavailable')))

  expect(scenes.mountScene).not.toHaveBeenCalled()
  expect(host.querySelector('.scene')).not.toBeNull()
})

test('unmounting before the scene loads never mounts it', async () => {
  const scene = deferred()
  await act(() => root.render(<SceneCanvas className="scene" interactive load={scene.load} />))
  await act(() => root.render(null))
  await act(async () => scene.resolve({ mountScene: scenes.mountScene }))

  expect(scenes.mountScene).not.toHaveBeenCalled()
  expect(scenes.dispose).not.toHaveBeenCalled()
})

test('the full gate loads the portal and moves its camera in on Explore', async () => {
  vi.useFakeTimers()
  reducedMotion(false)
  const explore = vi.fn()
  await act(() => root.render(<Gate mode="full" onExplore={explore} />))
  await act(async () => { await vi.dynamicImportSettled() })

  expect(scenes.mountScene).toHaveBeenCalledWith(host.querySelector('.museum-gate__scene'), true, { onCardSelect: undefined })
  await act(() => host.querySelector<HTMLButtonElement>('.museum-gate__action')!.click())
  expect(scenes.enter).toHaveBeenCalledOnce()
  expect(host.querySelector('main')?.getAttribute('aria-busy')).toBe('true')
  const fade = host.querySelector<HTMLElement>('.museum-gate__fade')!
  expect(fade.style.animationDelay).toBe(`${gateEntry.fadeDelayMs}ms`)
  expect(fade.style.animationDuration).toBe(`${gateEntry.fadeMs}ms`)

  await act(() => vi.advanceTimersByTime(gateEntry.fadeDelayMs + gateEntry.fadeMs))
  expect(explore).toHaveBeenCalledOnce()
})

test('with reduced motion the gate fades without moving the camera', async () => {
  vi.useFakeTimers()
  reducedMotion(true)
  const explore = vi.fn()
  await act(() => root.render(<Gate mode="full" onExplore={explore} />))
  await act(async () => { await vi.dynamicImportSettled() })
  await act(() => host.querySelector<HTMLButtonElement>('.museum-gate__action')!.click())

  expect(scenes.enter).not.toHaveBeenCalled()
  const fade = host.querySelector<HTMLElement>('.museum-gate__fade')!
  expect(fade.style.animationDelay).toBe('325ms')
  expect(fade.style.animationDuration).toBe('975ms')

  await act(() => vi.advanceTimersByTime(1299))
  expect(explore).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTime(1))
  expect(explore).toHaveBeenCalledOnce()
})

test('the light gate shows a still portal and the text gate none', async () => {
  await act(() => root.render(<Gate mode="light" onExplore={vi.fn()} />))
  await act(async () => { await vi.dynamicImportSettled() })
  expect(scenes.mountScene).toHaveBeenCalledWith(host.querySelector('.museum-gate__scene'), false, { onCardSelect: undefined })

  await act(() => root.render(<Gate mode="text" onExplore={vi.fn()} />))
  expect(host.querySelector('.museum-gate__scene')).toBeNull()
})

test('discovery reveals 2046 in an interactive scene unless text mode is chosen', async () => {
  const props = { revealing: true, onStartRevelation: vi.fn(), onRevealFuture: vi.fn(), onSkip: vi.fn() }
  await act(() => root.render(<Discovery mode="full" {...props} />))
  await act(async () => { await vi.dynamicImportSettled() })

  expect(props.onStartRevelation).not.toHaveBeenCalled()
  expect(scenes.mountScene).toHaveBeenCalledWith(host.querySelector('.museum-discovery__scene'), true, { onCardSelect: expect.any(Function) })
  expect(host.querySelector('h1')?.textContent).toBe('2046')

  await act(() => root.render(<Discovery mode="text" {...props} />))
  expect(host.querySelector('.museum-discovery__scene')).toBeNull()
  expect(host.querySelector('h1')?.textContent).toBe('2046')
})

const crispr = {
  image: '/images/discovery/image2.webp',
  title: 'CRISPR-Cas9',
  year: 2012,
  future: false,
  domain: 'Santé',
  countries: 'US · FR · DE',
  brief: 'Un outil de ciseaux moléculaires.',
  impact: 'Ouvre la voie à des thérapies ciblées.',
}

/** Renders discovery and opens the popup the way the scene does when a card is clicked. */
async function openCard(card: typeof crispr = crispr) {
  const props = { revealing: true, onStartRevelation: vi.fn(), onRevealFuture: vi.fn(), onSkip: vi.fn() }
  await act(() => root.render(<Discovery mode="full" {...props} />))
  await act(async () => { await vi.dynamicImportSettled() })
  const { onCardSelect } = scenes.mountScene.mock.calls.at(-1)![2] as { onCardSelect(selected: typeof crispr): void }
  const opener = host.querySelector<HTMLButtonElement>('.museum-discovery__action')!
  opener.focus()
  const resumed = vi.fn()
  window.addEventListener('museum:discovery-resume', resumed)
  await act(() => onCardSelect(card))
  return { opener, resumed }
}

function dialog() {
  return host.querySelector<HTMLElement>('[role="dialog"]')
}

test('discovery asks to start the revelation when it is not yet revealing', async () => {
  const props = { revealing: false, onStartRevelation: vi.fn(), onRevealFuture: vi.fn(), onSkip: vi.fn() }
  await act(() => root.render(<Discovery mode="light" {...props} />))
  expect(props.onStartRevelation).toHaveBeenCalledOnce()
})

test('a selected card opens a labelled dialog with its archive and focus on its close button', async () => {
  await openCard()
  const card = dialog()!

  expect(card.getAttribute('aria-modal')).toBe('true')
  expect(host.querySelector(`#${card.getAttribute('aria-labelledby')}`)?.textContent).toBe('CRISPR-Cas9')
  expect(card.className).toBe('museum-discovery__card museum-discovery__card--hist')
  expect(card.querySelector('.museum-discovery__card-tag')?.textContent).toBe('Historique · 2012')
  expect(card.querySelector('.museum-discovery__card-countries')?.textContent).toBe('Pays : US · FR · DE | Domaine : Santé')
  const image = card.querySelector('img')!
  expect(image.getAttribute('src')).toBe('/images/discovery/image2.webp')
  expect(image.getAttribute('alt')).toBe('Illustration : CRISPR-Cas9')
  expect([...card.querySelectorAll('p')].map((paragraph) => paragraph.textContent)).toEqual([
    'Un outil de ciseaux moléculaires.',
    'Ouvre la voie à des thérapies ciblées.',
  ])
  expect(document.activeElement).toBe(card.querySelector('.museum-discovery__card-close'))

  // Tab cannot leave the dialog: its close button is the only control.
  const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
  host.querySelector<HTMLButtonElement>('.museum-discovery__action')!.focus()
  window.dispatchEvent(tab)
  expect(tab.defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(card.querySelector('.museum-discovery__card-close'))
})

test('a prospective card is tagged as an unverified scenario', async () => {
  await openCard({ ...crispr, title: 'Canopée de brouillard', year: 2034, future: true })
  expect(dialog()!.className).toBe('museum-discovery__card')
  expect(dialog()!.querySelector('.museum-discovery__card-tag')?.textContent).toBe('Scénario prospectif (non vérifié) · 2034')
})

test('the close button shuts the dialog, resumes the scene and returns focus', async () => {
  const { opener, resumed } = await openCard()
  await act(() => host.querySelector<HTMLButtonElement>('.museum-discovery__card-close')!.click())

  expect(dialog()).toBeNull()
  expect(resumed).toHaveBeenCalledOnce()
  expect(document.activeElement).toBe(opener)
  window.removeEventListener('museum:discovery-resume', resumed)
})

test('Escape shuts the dialog and other keys leave it open', async () => {
  const { resumed } = await openCard()
  await act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })))
  expect(dialog()).not.toBeNull()

  await act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
  expect(dialog()).toBeNull()
  expect(resumed).toHaveBeenCalledOnce()

  // Once closed, Escape is no longer handled.
  await act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
  expect(resumed).toHaveBeenCalledOnce()
  window.removeEventListener('museum:discovery-resume', resumed)
})

test('clicking outside the card shuts the dialog, clicking inside it does not', async () => {
  const { resumed } = await openCard()
  await act(() => dialog()!.querySelector('h2')!.click())
  expect(dialog()).not.toBeNull()

  await act(() => host.querySelector<HTMLElement>('.museum-discovery__popup')!.click())
  expect(dialog()).toBeNull()
  expect(resumed).toHaveBeenCalledOnce()
  window.removeEventListener('museum:discovery-resume', resumed)
})

test('the discovery button keeps its focus when skipping to the 2046 finale and the archives', async () => {
  const props = { revealing: true, onStartRevelation: vi.fn(), onRevealFuture: vi.fn(), onSkip: vi.fn() }
  const heard: string[] = []
  const record = (event: Event) => heard.push(event.type)
  const eventTypes = ['museum:discovery-reveal', 'museum:discovery-skip', 'museum:discovery-finale']
  for (const type of eventTypes) window.addEventListener(type, record)
  await act(() => root.render(<Discovery mode="full" {...props} />))
  const action = () => host.querySelector<HTMLButtonElement>('.museum-discovery__action')!

  expect(action().textContent).toContain('Accéder aux archives')
  await act(() => { window.dispatchEvent(new Event('museum:discovery-scene-ready')) })
  // The reveal step is a visible "Interagir" button, still the one forward button.
  const forward = action()
  expect(forward.textContent).toContain('Interagir')
  expect(host.querySelector('figcaption')?.textContent).toContain('« Interagir »')
  expect(forward.type).toBe('button')
  expect(host.querySelectorAll('.museum-discovery__action')).toHaveLength(1)
  await act(() => action().click())
  expect(heard).toEqual(['museum:discovery-reveal'])

  await act(() => {
    forward.focus()
    window.dispatchEvent(new Event('museum:discovery-revealed'))
  })
  expect(action().textContent).toContain('Passer')
  expect(host.querySelector('figcaption')?.textContent).toContain('« Passer »')
  expect(document.activeElement).toBe(action())
  await act(() => action().click())
  expect(heard).toEqual(['museum:discovery-reveal', 'museum:discovery-skip'])

  await act(() => { window.dispatchEvent(new Event('museum:discovery-sequence-ready')) })
  expect(action()).toBe(forward)
  expect(action().textContent).toContain('Continuer')
  expect(host.querySelector('figcaption')?.textContent).toContain('« Continuer »')
  expect(host.textContent).toContain('Les archives de 2027 à 2046 sont révélées.')
  await act(() => action().click())
  expect(heard).toEqual(eventTypes)
  expect(host.querySelector('.museum-discovery__finale-text')?.textContent).toBe('Aujourd’hui 10/11/2046')

  expect(action().textContent).toContain('Accéder aux archives')
  await act(() => action().click())
  expect(props.onRevealFuture).toHaveBeenCalledOnce()
  for (const type of eventTypes) window.removeEventListener(type, record)
})

test('clicking the blue orb opens the maps, and leaving the discovery stops listening', async () => {
  const props = { revealing: true, onStartRevelation: vi.fn(), onRevealFuture: vi.fn(), onSkip: vi.fn() }
  await act(() => root.render(<Discovery mode="full" {...props} />))

  await act(() => { window.dispatchEvent(new Event('museum:discovery-go-maps')) })
  expect(props.onRevealFuture).toHaveBeenCalledOnce()

  await act(() => root.render(null))
  window.dispatchEvent(new Event('museum:discovery-go-maps'))
  expect(props.onRevealFuture).toHaveBeenCalledOnce()
})

test('Cosette appears at the gate, with an introduction even without WebGL', async () => {
  await act(() => root.render(<Gate mode="full" onExplore={vi.fn()} />))
  await vi.waitFor(() => expect(host.querySelector('[data-cosette-model]')).not.toBeNull())
  expect(host.querySelector('figcaption')?.textContent).toContain('Cosette')

  const model = host.querySelector<HTMLElement>('.journey-cosette__model')!
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: window.innerWidth, clientY: 0 }))
  expect(model.style.getPropertyValue('--cosette-pointer-x')).toBe('24px')
  expect(model.style.getPropertyValue('--cosette-pointer-y')).toBe('-14px')

  vi.stubGlobal('WebGL2RenderingContext', undefined)
  await act(() => root.render(<Gate mode="text" onExplore={vi.fn()} />))
  expect(host.querySelector('[data-cosette-model]')).toBeNull()
  expect(host.querySelector('figcaption')?.textContent).toContain('Cosette')
})

test('Cosette speaks only when requested and stops when leaving the stage', async () => {
  const play = vi.fn().mockResolvedValue(undefined)
  const pause = vi.fn()
  const audio = vi.fn(function Audio() {
    return { play, pause, removeAttribute: vi.fn(), load: vi.fn() }
  })
  vi.stubGlobal('Audio', audio)
  await act(() => root.render(<Gate mode="text" onExplore={vi.fn()} />))
  expect(audio).not.toHaveBeenCalled()

  const listen = host.querySelector<HTMLButtonElement>('.journey-cosette__listen')!
  await act(() => listen.click())
  expect(audio).toHaveBeenCalledWith(expect.stringContaining('/mnemo/voice/hello.ogg'))
  expect(play).toHaveBeenCalledOnce()

  await act(() => root.render(null))
  expect(pause).toHaveBeenCalledOnce()
})
