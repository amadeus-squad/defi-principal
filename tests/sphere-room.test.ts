import { ACESFilmicToneMapping, CanvasTexture, Group, Mesh, PerspectiveCamera, Vector3 } from 'three'
import type { MeshBasicMaterial, Scene, ToneMapping } from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { mountSphereRoom, scatterOnSphere, seeded } from '../src/scenes/room/sphereRoom'
import { ROOM_ITEMS } from './fixtures/room-items'

// jsdom has no WebGL: replace the renderer with a recorder and keep the rest of Three.js real.
const { FakeRenderer, renderers } = vi.hoisted(() => {
  const renderers: InstanceType<typeof FakeRenderer>[] = []

  class FakeRenderer {
    readonly frames: { scene: Scene; direction: Vector3 }[] = []
    camera: PerspectiveCamera | null = null
    toneMapping = 0 as ToneMapping
    setPixelRatio = vi.fn()
    setSize = vi.fn()
    dispose = vi.fn()
    forceContextLoss = vi.fn()

    constructor() {
      renderers.push(this)
    }

    render(scene: Scene, camera: PerspectiveCamera) {
      this.camera = camera
      this.frames.push({ scene, direction: camera.getWorldDirection(new Vector3()) })
    }
  }

  return { FakeRenderer, renderers }
})

vi.mock('three', async (importOriginal) => ({
  ...await importOriginal<typeof import('three')>(),
  WebGLRenderer: FakeRenderer,
}))

const IMAGE_DIST = 16.5

let frames: Map<number, FrameRequestCallback>
let nextFrame: number
let now: number
let reducedMotion: boolean
let webgl: boolean
let failing: Set<string>
let main: HTMLElement
let host: HTMLDivElement
let resize: () => void

/** A 2D context that records nothing but answers every call the room makes. */
function context2d() {
  const gradient = { addColorStop: vi.fn() }
  const state: Record<string | symbol, unknown> = {
    measureText: (text: string) => ({ width: text.length * 24 }),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
  }
  return new Proxy(state, {
    get: (target, key) => (key in target ? target[key] : (target[key] = vi.fn())),
    set: (target, key, value) => {
      target[key] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

function setSize(width: number, height: number) {
  Object.defineProperty(host, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(host, 'clientHeight', { configurable: true, value: height })
  host.getBoundingClientRect = () => ({ left: 0, top: 0, width, height }) as DOMRect
}

/** Runs queued animation frames at increasing times until none are left or `count` ran. */
function runFrames(count = 1) {
  for (let index = 0; index < count && frames.size > 0; index++) {
    const queued = [...frames.values()]
    frames.clear()
    now += 16
    for (const callback of queued) callback(now)
  }
}

/** Lets the fonts and images settle so the cards are built. */
async function loadCards() {
  await new Promise((resolve) => setTimeout(resolve, 0))
  await Promise.resolve()
}

function renderer() {
  return renderers.at(-1)!
}

function lastFrame() {
  return renderer().frames.at(-1)!
}

function cards(scene: Scene) {
  return scene.children.filter((child): child is Group => child instanceof Group)
}

function key(name: string, target: EventTarget = main) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

function wheel(deltaY: number) {
  const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })
  host.dispatchEvent(event)
  return event
}

function status() {
  return main.querySelector('[role="status"]')!.textContent
}

function panel() {
  return main.querySelector<HTMLElement>('.info')
}

function clickAt(clientX: number, clientY: number) {
  host.querySelector('canvas')!.dispatchEvent(new MouseEvent('click', { clientX, clientY, bubbles: true }))
}

/** How far the camera looks from card `index`, in radians. */
function angleTo(index: number) {
  return lastFrame().direction.angleTo(scatterOnSphere(ROOM_ITEMS.length)[index])
}

async function mount(interactive = true, onSelect?: (id: string) => void) {
  const mounted = mountSphereRoom(host, { interactive, items: ROOM_ITEMS, onSelect })!
  runFrames()
  await loadCards()
  runFrames()
  return { mounted, scene: lastFrame().scene }
}

beforeEach(() => {
  renderers.length = 0
  frames = new Map()
  nextFrame = 1
  now = 0
  reducedMotion = false
  webgl = true
  failing = new Set(['/images/discovery/image2.webp'])

  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrame++
    frames.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) {
      resize = callback
    }
    observe() {}
    disconnect() {}
  })
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches() { return reducedMotion },
    addEventListener() {},
    removeEventListener() {},
  }))
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(kind: string) {
    if (kind === 'webgl2') return webgl ? ({} as WebGL2RenderingContext) : null
    return context2d()
  } as typeof HTMLCanvasElement.prototype.getContext)
  // Images "load" on the next turn: listed URLs fail, the others succeed at 1600×1000.
  vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(function load(this: HTMLImageElement, url: string) {
    setTimeout(() => (failing.has(url) ? this.onerror : this.onload)?.call(this, new Event('load')))
  })
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(1600)
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(460)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300)
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: vi.fn(() => Promise.resolve([])) } })

  main = document.createElement('main')
  host = document.createElement('div')
  main.append(host)
  document.body.append(main)
  setSize(1200, 600)
})

afterEach(() => {
  main.remove()
  delete (document as { fonts?: unknown }).fonts
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('the cards are scattered on the sphere, away from its poles and from each other', () => {
  const route = scatterOnSphere(ROOM_ITEMS.length)

  expect(route).toHaveLength(ROOM_ITEMS.length)
  for (const point of route) {
    expect(point.length()).toBeCloseTo(IMAGE_DIST, 5)
    expect(Math.abs(point.y)).toBeLessThanOrEqual(IMAGE_DIST * 0.65)
  }
  for (const [index, point] of route.entries()) {
    for (const other of route.slice(index + 1)) expect(point.distanceTo(other)).toBeGreaterThanOrEqual(9 * IMAGE_DIST / 11.5)
  }
  // The route always moves on to the nearest card left.
  expect(route[1].distanceTo(route[0])).toBeLessThanOrEqual(Math.min(...route.slice(2).map((point) => point.distanceTo(route[0]))))
  expect(seeded(3, 2)).toBeGreaterThanOrEqual(0)
  expect(seeded(3, 2)).toBeLessThan(1)
  expect(seeded(3, 2)).toBe(seeded(3, 2))
})

test('a crowded sphere still places every card', () => {
  expect(scatterOnSphere(60)).toHaveLength(60)
  expect(scatterOnSphere(0)).toEqual([])
})

test('nothing mounts when the browser refuses a WebGL 2 context', () => {
  webgl = false
  expect(mountSphereRoom(host, { interactive: true, items: ROOM_ITEMS })).toBeUndefined()
  expect(main.querySelector('[role="status"]')).toBeNull()
  expect(host.querySelector('canvas')).toBeNull()
})

test('the room renders with film tone mapping and builds one card per item, with a placeholder for a missing image', async () => {
  const { mounted, scene } = await mount()

  expect(renderer().toneMapping).toBe(ACESFilmicToneMapping)
  expect(lastFrame().scene).toBe(scene)
  expect(cards(scene)).toHaveLength(ROOM_ITEMS.length)
  expect(scene.children.filter((child) => child instanceof Line2)).toHaveLength(ROOM_ITEMS.length * 2)
  // The second image fails: its plate is drawn from an 800×560 placeholder instead.
  const plate = (index: number) => {
    const [, image] = cards(scene)[index].children[0].children as Mesh<never, MeshBasicMaterial>[]
    return (image.material.map as CanvasTexture).image as HTMLCanvasElement
  }
  expect([plate(0).width, plate(0).height]).toEqual([1024, 640])
  expect([plate(1).width, plate(1).height]).toEqual([800, 560])
  // The camera starts on the first card and the room says where it is.
  expect(angleTo(0)).toBeLessThan(1e-6)
  expect(status()).toBe('Carte 1 sur 9 : CRISPR-Cas9 Gene Editing. Entrée pour ouvrir la fiche.')
  mounted.dispose()
})

test('without a font API or a 2D context the cards are still built', async () => {
  delete (document as { fonts?: unknown }).fonts
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(function getContext(kind: string) {
    return kind === 'webgl2' ? ({} as WebGL2RenderingContext) : null
  } as typeof HTMLCanvasElement.prototype.getContext)
  const { scene } = await mount()
  expect(cards(scene)).toHaveLength(ROOM_ITEMS.length)
})

test('fonts that never load only delay the cards', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: () => new Promise(() => {}) } })
  const mounted = mountSphereRoom(host, { interactive: true, items: ROOM_ITEMS })!
  runFrames()
  await vi.advanceTimersByTimeAsync(10)
  expect(cards(lastFrame().scene)).toHaveLength(0)
  await vi.advanceTimersByTimeAsync(2500)
  runFrames()
  expect(cards(lastFrame().scene)).toHaveLength(ROOM_ITEMS.length)
  mounted.dispose()
})

test('the arrow keys walk the route both ways, one card at a time', async () => {
  await mount()

  expect(key('ArrowUp').defaultPrevented).toBe(true)
  expect(status()).toContain('Carte 2 sur 9')
  // A key pressed mid-way is swallowed without skipping a card.
  expect(key('ArrowUp').defaultPrevented).toBe(true)
  runFrames()
  expect(angleTo(0)).toBeGreaterThan(0)
  expect(angleTo(1)).toBeGreaterThan(0)
  runFrames(40)
  expect(angleTo(1)).toBeLessThan(1e-6)
  expect(status()).toContain('Carte 2 sur 9')

  key('ArrowDown')
  runFrames(40)
  key('ArrowDown')
  runFrames(40)
  expect(angleTo(8)).toBeLessThan(1e-6)
  expect(status()).toBe('Carte 9 sur 9 : Placeholder Title Nine. Entrée pour ouvrir la fiche.')
  expect(key('ArrowLeft').defaultPrevented).toBe(false)
})

test('with reduced motion a step jumps straight to the next card', async () => {
  reducedMotion = true
  await mount()

  key('ArrowUp')
  runFrames()
  expect(angleTo(1)).toBeLessThan(1e-6)
  expect(frames.size).toBe(0)
})

test('the wheel steps once a full notch has built up, then rests', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  reducedMotion = true
  const mounted = mountSphereRoom(host, { interactive: true, items: ROOM_ITEMS })!
  runFrames()
  await vi.advanceTimersByTimeAsync(10)

  expect(wheel(100).defaultPrevented).toBe(true)
  expect(status()).toContain('Carte 1 sur 9')
  // A pause forgets a half gesture.
  vi.advanceTimersByTime(200)
  wheel(100)
  expect(status()).toContain('Carte 1 sur 9')
  // A change of direction starts over.
  wheel(-120)
  wheel(-100)
  expect(status()).toContain('Carte 9 sur 9')
  // Just after a step the wheel rests.
  wheel(-300)
  expect(status()).toContain('Carte 9 sur 9')
  now += 400
  wheel(200)
  expect(status()).toContain('Carte 1 sur 9')

  // While the camera moves, the wheel is swallowed.
  reducedMotion = false
  now += 400
  wheel(200)
  expect(status()).toContain('Carte 2 sur 9')
  now += 400
  expect(wheel(-300).defaultPrevented).toBe(true)
  expect(status()).toContain('Carte 2 sur 9')
  mounted.dispose()
})

test('Enter opens the current card as a labelled panel, Escape closes it and gives focus back', async () => {
  const heading = document.createElement('h1')
  heading.tabIndex = -1
  main.append(heading)
  heading.focus()
  await mount()

  const opened = key('Enter', heading)
  expect(opened.defaultPrevented).toBe(true)
  const info = panel()!
  expect(info.getAttribute('role')).toBe('dialog')
  expect(info.className).toBe('info hist')
  const title = info.querySelector('h2')!
  expect(info.getAttribute('aria-labelledby')).toBe(title.id)
  expect(title.textContent).toBe('CRISPR-Cas9 Gene Editing')
  expect(info.textContent).toContain('Pays : US · SE · FR | Domaine : 01 · HEALTH')
  expect(info.textContent).toContain('Impact documenté')
  expect(info.querySelector('.btn')).toBeNull()
  const close = info.querySelector<HTMLButtonElement>('.close')!
  expect(close.getAttribute('aria-label')).toBe('Fermer la fiche')
  expect(document.activeElement).toBe(close)
  // Enter on a button inside the panel is the button's own business.
  expect(key('Enter', close).defaultPrevented).toBe(false)

  runFrames()
  expect(info.style.visibility).toBe('visible')
  expect(info.style.transform).toMatch(/^translate\(\d+px, \d+px\)$/)

  key('Escape', close)
  expect(panel()).toBeNull()
  expect(document.activeElement).toBe(heading)
  key('Escape')
})

test('the panel selects the prospective card, and Enter or the close button toggles it', async () => {
  const onSelect = vi.fn()
  await mount(true, onSelect)
  key('ArrowUp')
  runFrames(40)
  key('ArrowUp')
  runFrames(40)

  key('Enter')
  const info = panel()!
  expect(info.className).toBe('info pros')
  expect(info.textContent).toContain('Résumé du scénario')
  expect(info.textContent).toContain('Impact humain projeté')
  const open = info.querySelector<HTMLButtonElement>('.btn')!
  open.click()
  expect(document.activeElement).toBe(open)
  expect(onSelect).toHaveBeenCalledWith(ROOM_ITEMS[2].id)

  key('Enter')
  expect(panel()).toBeNull()
  key('Enter')
  info.ownerDocument.querySelector<HTMLButtonElement>('.info .close')!.click()
  expect(panel()).toBeNull()

  // Moving on closes an open panel.
  key('Enter')
  key('ArrowUp')
  expect(panel()).toBeNull()
})

test('clicking a card toggles its panel; clicks elsewhere, or on a still room, do nothing', async () => {
  const { mounted } = await mount()

  clickAt(5, 5)
  expect(panel()).toBeNull()
  clickAt(600, 300)
  expect(panel()?.querySelector('h2')?.textContent).toBe('CRISPR-Cas9 Gene Editing')
  expect(document.activeElement).not.toBe(panel()!.querySelector('.close'))
  clickAt(600, 300)
  expect(panel()).toBeNull()
  mounted.dispose()

  await mount(false)
  clickAt(600, 300)
  expect(panel()).toBeNull()
})

test('a narrow room keeps the panel on screen', async () => {
  setSize(500, 400)
  await mount()
  key('Enter')
  runFrames()
  expect(panel()!.style.transform).toBe('translate(24px, 50px)')
})

test('the free view hands the camera to orbit controls and gives the route back after', async () => {
  const { mounted } = await mount()
  key('Enter')
  mounted.setFreeView(true)
  expect(panel()).toBeNull()
  runFrames()

  // The route no longer answers the keys or the wheel.
  expect(key('ArrowUp').defaultPrevented).toBe(false)
  wheel(400)
  expect(status()).toContain('Carte 1 sur 9')
  expect(lastFrame().direction.angleTo(scatterOnSphere(9)[0])).toBeLessThan(1e-3)

  // A card opened in the free view hides its panel once turned away from.
  clickAt(600, 300)
  expect(panel()).not.toBeNull()
  host.setPointerCapture = vi.fn()
  host.releasePointerCapture = vi.fn()
  host.hasPointerCapture = vi.fn(() => true)
  const drag = (type: string, clientX: number) => {
    const event = new PointerEvent(type, { clientX, clientY: 300, pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true })
    ;(type === 'pointerdown' ? host : document).dispatchEvent(event)
  }
  drag('pointerdown', 600)
  drag('pointermove', 900)
  drag('pointerup', 900)
  runFrames(200)
  expect(lastFrame().direction.angleTo(scatterOnSphere(9)[0])).toBeGreaterThan(Math.PI / 2)
  expect(panel()!.style.visibility).toBe('hidden')

  mounted.setFreeView(false)
  runFrames()
  expect(angleTo(0)).toBeLessThan(1e-6)
  expect(key('ArrowUp').defaultPrevented).toBe(true)
  // Switching to the same view again changes nothing.
  mounted.setFreeView(false)
  runFrames(40)
  expect(angleTo(1)).toBeLessThan(1e-6)
  mounted.dispose()
})

test('the free view under reduced motion jumps a transition to its end', async () => {
  const { mounted } = await mount()
  key('ArrowUp')
  runFrames()
  reducedMotion = true
  mounted.setFreeView(true)
  runFrames()
  mounted.setFreeView(false)
  runFrames()
  expect(angleTo(1)).toBeLessThan(1e-6)
})

test('the smoke drifts, line widths follow the size and the context menu stays closed', async () => {
  const { scene } = await mount()
  const smoke = scene.children.find((child) => child.type === 'Points')!
  const before = smoke.rotation.y
  runFrames(3)
  expect(smoke.rotation.y).toBeGreaterThan(before)

  setSize(800, 400)
  resize()
  const line = scene.children.find((child): child is Line2 => child instanceof Line2)!
  expect(line.material.resolution.toArray()).toEqual([800, 400])

  const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
  host.dispatchEvent(menu)
  expect(menu.defaultPrevented).toBe(true)
})

test('disposing releases the renderer, the panel and every listener', async () => {
  const { mounted, scene } = await mount()
  key('Enter')
  const geometry = vi.spyOn(cards(scene)[0].children[0].children[1] as Mesh, 'geometry', 'get')
  mounted.dispose()

  expect(geometry).toHaveBeenCalled()
  expect(renderer().dispose).toHaveBeenCalledOnce()
  expect(main.querySelector('[role="status"]')).toBeNull()
  expect(panel()).toBeNull()
  expect(host.querySelector('canvas')).toBeNull()
  expect(key('ArrowUp').defaultPrevented).toBe(false)
  expect(wheel(400).defaultPrevented).toBe(false)
})

test('a room left before its images load never builds its cards', async () => {
  const mounted = mountSphereRoom(host, { interactive: true, items: ROOM_ITEMS })!
  runFrames()
  const { scene } = lastFrame()
  mounted.dispose()
  await loadCards()
  expect(cards(scene)).toHaveLength(0)
})
