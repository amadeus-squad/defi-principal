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
  await act(() => host.querySelector('button')!.click())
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
  await act(() => host.querySelector('button')!.click())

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
