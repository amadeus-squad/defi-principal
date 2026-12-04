import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { museumAchievements } from '../src/app/museumCatalogue'
import { MuseumDetails } from '../src/ui/detail/MuseumDetails'

const gl = vi.hoisted(() => ({
  create: vi.fn(),
  render: vi.fn(),
  resize: vi.fn(),
  dispose: vi.fn(),
}))

vi.mock('three', async (original) => ({
  ...await original<typeof import('three')>(),
  WebGLRenderer: class {
    readonly domElement = document.createElement('canvas')
    readonly render = gl.render
    readonly setSize = gl.resize
    readonly dispose = gl.dispose
    setPixelRatio() {}
    constructor() { gl.create() }
  },
}))

let host: HTMLDivElement
let root: Root
let frames: Map<number, FrameRequestCallback>
const drawn = vi.fn()

function showModal(this: HTMLDialogElement) { this.open = true }
function close(this: HTMLDialogElement) { this.open = false }

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('Image', class {
    naturalWidth = 100
    naturalHeight = 160
    onload?: () => void
    onerror?: () => void
    set src(url: string) {
      if (url.includes('-2.')) this.onerror?.()
      else this.onload?.()
    }
  })
  frames = new Map()
  let id = 0
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++id, fn); return id })
  vi.stubGlobal('cancelAnimationFrame', (frame: number) => { frames.delete(frame) })
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: showModal })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: close })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    strokeRect() {},
    fillText() {},
    measureText(text: string) { return { width: text.length * 18 } },
    drawImage: drawn,
  } as unknown as CanvasRenderingContext2D)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetAllMocks()
})

function button(scope: ParentNode, label: string) {
  return [...scope.querySelectorAll('button')].find((element) => element.textContent?.includes(label))!
}

async function openBook() {
  const onClose = vi.fn()
  await act(() => root.render(
    <MuseumDetails achievement={museumAchievements[0]} allowImmersive mode="book" restored={false}
      onClose={onClose} onOpenBook={() => {}} onRestore={() => {}} onSelectRelated={() => {}} />,
  ))
  const opener = button(host, 'Feuilleter en 3D')
  opener.focus()
  await act(() => opener.click())
  return { dialog: host.querySelector<HTMLDialogElement>('.museum-book')!, opener, onClose }
}

function runFrames() {
  for (let i = 0; i < 60 && frames.size > 0; i++) {
    const pending = [...frames.values()]
    frames.clear()
    for (const draw of pending) draw(i * 16)
  }
  expect(frames.size).toBe(0)
}

test('turns the 3D pages with buttons, keys and the canvas without discarding the accessible book', async () => {
  const { dialog, opener, onClose } = await openBook()
  const stage = dialog.querySelector('.museum-book__stage')!
  await vi.waitFor(() => expect(stage.querySelector('[role="status"]')?.textContent).toBe('Couverture'))
  const status = stage.querySelector('[role="status"]')!
  const next = button(stage, 'Suivant')
  const previous = button(stage, 'Précédent')
  const canvas = stage.querySelector('canvas')!
  expect(dialog.open).toBe(true)
  expect(previous.disabled).toBe(true)
  expect(drawn).toHaveBeenCalledTimes(2) // The missing detail falls back to the main image.

  runFrames()
  expect(gl.render).toHaveBeenCalled()
  next.click()
  expect(status.textContent).toBe('Pages 1–2')
  runFrames()

  function press(key: string, altKey = false) {
    next.dispatchEvent(new KeyboardEvent('keydown', { key, altKey, bubbles: true }))
  }
  press('ArrowRight', true)
  press('Tab')
  expect(status.textContent).toBe('Pages 1–2')
  press('ArrowRight')
  expect(status.textContent).toBe('Pages 3–4')
  canvas.click()
  expect(status.textContent).toBe('Dernière couverture')
  expect(next.disabled).toBe(true)
  press('ArrowRight')
  expect(status.textContent).toBe('Dernière couverture')
  canvas.click()
  previous.click()
  press('ArrowLeft')
  expect(status.textContent).toBe('Couverture')
  window.dispatchEvent(new Event('resize'))
  expect(gl.resize).toHaveBeenCalledTimes(2)

  await act(() => dialog.dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true })))
  expect(gl.dispose).toHaveBeenCalledOnce()
  expect(frames.size).toBe(0)
  expect(onClose).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(opener)
  expect(host.querySelector('.archive-detail[open]')).not.toBeNull()
})

test('returns to the readable book when the WebGL renderer cannot start', async () => {
  gl.create.mockImplementationOnce(() => { throw new Error('No WebGL context') })
  const { dialog, opener } = await openBook()
  await vi.waitFor(() => expect(dialog.textContent).toContain('La 3D est indisponible'))
  await act(() => button(dialog, 'Quitter la 3D').click())
  expect(host.querySelector('.museum-book')).toBeNull()
  expect(document.activeElement).toBe(opener)
})

test('releases WebGL if the page textures cannot be generated', async () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
  const { dialog } = await openBook()
  await vi.waitFor(() => expect(dialog.textContent).toContain('La 3D est indisponible'))
  expect(gl.dispose).toHaveBeenCalledOnce()
  expect(dialog.querySelector('canvas')).toBeNull()
})
