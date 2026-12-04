import { PerspectiveCamera, Texture, TextureLoader, Vector3 } from 'three'
import type { LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry, Scene } from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { gateEntry } from '../src/scenes/gate/gateEntry'
import { portalFragment, portalVertex } from '../src/scenes/gate/portalMaterial'
import { mountScene as mountPortal } from '../src/scenes/gate/portalScene'
import { mountScene as mountReveal } from '../src/scenes/gate/revealScene'

interface Frame {
  scene: Scene
  fov: number
  position: { x: number; y: number; z: number }
  rotation: { x: number; y: number }
}

// jsdom has no WebGL: replace the renderer with a recorder and keep the rest of Three.js real.
const { FakeRenderer, renderers } = vi.hoisted(() => {
  const renderers: InstanceType<typeof FakeRenderer>[] = []

  class FakeRenderer {
    readonly frames: Frame[] = []
    readonly options: { canvas: HTMLCanvasElement }
    setPixelRatio = vi.fn()
    setSize = vi.fn()
    dispose = vi.fn()
    forceContextLoss = vi.fn()

    constructor(options: { canvas: HTMLCanvasElement }) {
      this.options = options
      renderers.push(this)
    }

    render(scene: Scene, camera: PerspectiveCamera) {
      // Like the real renderer, refresh world matrices so raycasts see what was drawn.
      scene.updateMatrixWorld()
      if (camera.parent === null) camera.updateMatrixWorld()
      this.frames.push({
        scene,
        fov: camera.fov,
        position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        rotation: { x: camera.rotation.x, y: camera.rotation.y },
      })
    }
  }

  return { FakeRenderer, renderers }
})

vi.mock('three', async (importOriginal) => ({
  ...await importOriginal<typeof import('three')>(),
  WebGLRenderer: FakeRenderer,
}))

let frames: Map<number, FrameRequestCallback>
let nextFrame: number
let resizeObservers: { callback: () => void; disconnect: ReturnType<typeof vi.fn> }[]
let reducedMotion: { matches: boolean; listeners: Set<() => void> }
let contexts: { webgl2: boolean; '2d': boolean }
let main: HTMLElement
let host: HTMLDivElement

function context2d() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  }
}

function setSize(width: number, height: number) {
  Object.defineProperty(host, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(host, 'clientHeight', { configurable: true, value: height })
}

/** Runs every queued animation frame at `time`, returning how many ran. */
function runFrames(time: number) {
  const queued = [...frames.values()]
  frames.clear()
  for (const callback of queued) callback(time)
  return queued.length
}

/** Advances frames until the scene stops asking for more. */
function settle(start: number, step = 16, limit = 400) {
  let time = start
  for (let count = 0; count < limit && frames.size > 0; count++) {
    time += step
    runFrames(time)
  }
  return time
}

function pointer(type: string, clientX: number, clientY: number, pointerType = 'mouse') {
  const event = new MouseEvent(type, { clientX, clientY, bubbles: true })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  main.dispatchEvent(event)
}

function lastFrame() {
  return renderers.at(-1)!.frames.at(-1)!
}

beforeEach(() => {
  renderers.length = 0
  frames = new Map()
  nextFrame = 1
  resizeObservers = []
  reducedMotion = { matches: false, listeners: new Set() }
  contexts = { webgl2: true, '2d': true }

  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrame++
    frames.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal('ResizeObserver', class {
    disconnect = vi.fn()
    constructor(readonly callback: () => void) {
      resizeObservers.push(this)
    }
    observe() {}
  })
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    get matches() { return reducedMotion.matches },
    addEventListener: (_type: string, listener: () => void) => reducedMotion.listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => reducedMotion.listeners.delete(listener),
  }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function getContext(kind: string) {
    if (kind === 'webgl2') return contexts.webgl2 ? ({} as WebGL2RenderingContext) : null
    if (kind === '2d') return contexts['2d'] ? (context2d() as unknown as CanvasRenderingContext2D) : null
    return null
  } as typeof HTMLCanvasElement.prototype.getContext)

  main = document.createElement('main')
  host = document.createElement('div')
  main.append(host)
  document.body.append(main)
  setSize(800, 400)
  host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 400 }) as DOMRect
})

afterEach(() => {
  main.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('the portal material declares the shader stages it is built from', () => {
  expect(portalVertex).toContain('attribute float surface')
  expect(portalFragment).toContain('#include <colorspace_fragment>')
})

test('nothing mounts when the browser refuses a WebGL 2 context', () => {
  contexts.webgl2 = false
  expect(mountPortal(host, true)).toBeUndefined()
  expect(mountReveal(host, true)).toBeUndefined()
  expect(host.querySelector('canvas')).toBeNull()
  expect(renderers).toHaveLength(0)
})

test('the portal renders a frame sized to its host and marks WebGL as active', () => {
  const mounted = mountPortal(host, true)!
  const renderer = renderers[0]
  const canvas = host.querySelector('canvas')!

  expect(canvas.getAttribute('aria-hidden')).toBe('true')
  expect(renderer.options.canvas).toBe(canvas)
  expect(renderer.setSize).toHaveBeenCalledWith(800, 400, false)
  expect(renderer.setPixelRatio).toHaveBeenCalledWith(1)
  expect(host.dataset.renderer).toBeUndefined()

  expect(runFrames(16)).toBe(1)
  expect(host.dataset.renderer).toBe('webgl')
  const frame = lastFrame()
  expect(frame.fov).toBe(42)
  expect(frame.position).toEqual({ x: 0, y: 0.2, z: 11 })
  // The interactive portal adds floating dust next to the chamber.
  expect(frame.scene.children).toHaveLength(2)
  // A still scene stops requesting frames once drawn.
  expect(frames.size).toBe(0)

  mounted.dispose()
})

test('the portal camera follows the pointer and recentres when it leaves', () => {
  const mounted = mountPortal(host, true)!
  settle(0)

  pointer('pointermove', 800, 0)
  expect(frames.size).toBe(1)
  settle(16)
  const followed = lastFrame().position
  expect(followed.x).toBeCloseTo(0.31, 2)
  expect(followed.y).toBeCloseTo(0.2 + 0.18, 2)

  pointer('pointerleave', 0, 0)
  settle(5000)
  expect(lastFrame().position.x).toBeCloseTo(0, 2)

  // Touch input and empty bounds never move the camera.
  const drawn = renderers[0].frames.length
  pointer('pointermove', 10, 10, 'touch')
  host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect
  pointer('pointermove', 10, 10)
  expect(frames.size).toBe(0)
  expect(renderers[0].frames.length).toBe(drawn)

  mounted.dispose()
})

test('entering the portal moves the camera through it once', () => {
  const mounted = mountPortal(host, true)!
  settle(0)

  mounted.enter(1000)
  mounted.enter(5000)
  runFrames(1000 + gateEntry.travelMs / 2)
  expect(lastFrame().position.z).toBeCloseTo(11 - gateEntry.travel / 2, 5)
  settle(1000 + gateEntry.travelMs / 2)
  expect(lastFrame().position.z).toBeCloseTo(11 - gateEntry.travel, 5)

  mounted.dispose()
})

test('a passive portal ignores the pointer and the entrance', () => {
  const mounted = mountPortal(host, false)!
  settle(0)
  expect(lastFrame().scene.children).toHaveLength(1)

  pointer('pointermove', 800, 0)
  mounted.enter(10)
  expect(frames.size).toBe(0)
  mounted.dispose()
})

test('reduced motion keeps the camera still and snaps it back to centre', () => {
  const mounted = mountPortal(host, true)!
  settle(0)
  pointer('pointermove', 800, 400)
  runFrames(16)
  expect(lastFrame().position.x).not.toBe(0)

  reducedMotion.matches = true
  for (const listener of reducedMotion.listeners) listener()
  runFrames(32)
  expect(lastFrame().position).toEqual({ x: 0, y: 0.2, z: 11 })

  pointer('pointermove', 800, 0)
  mounted.enter(40)
  expect(frames.size).toBe(0)
  mounted.dispose()
})

test('resizing adapts the field of view and skips an empty host', () => {
  const mounted = mountPortal(host, true)!
  const renderer = renderers[0]
  settle(0)

  setSize(300, 600)
  resizeObservers[0].callback()
  runFrames(16)
  expect(lastFrame().fov).toBe(45)
  expect(renderer.setSize).toHaveBeenLastCalledWith(300, 600, false)

  setSize(0, 600)
  resizeObservers[0].callback()
  expect(renderer.setSize).toHaveBeenCalledTimes(2)
  expect(frames.size).toBe(0)
  mounted.dispose()
})

test('a lost context falls back until WebGL is restored', () => {
  const mounted = mountPortal(host, true)!
  const canvas = host.querySelector('canvas')!
  runFrames(16)
  pointer('pointermove', 800, 0)
  expect(frames.size).toBe(1)

  canvas.dispatchEvent(new Event('webglcontextlost'))
  expect(frames.size).toBe(0)
  expect(host.dataset.renderer).toBeUndefined()
  pointer('pointermove', 0, 0)
  expect(frames.size).toBe(0)

  canvas.dispatchEvent(new Event('webglcontextrestored'))
  expect(frames.size).toBe(1)
  runFrames(32)
  expect(host.dataset.renderer).toBe('webgl')
  mounted.dispose()
})

test('disposing releases the renderer, listeners and canvas', () => {
  const mounted = mountPortal(host, true)!
  const renderer = renderers[0]
  pointer('pointermove', 800, 0)

  mounted.dispose()
  expect(frames.size).toBe(0)
  expect(renderer.dispose).toHaveBeenCalledOnce()
  expect(renderer.forceContextLoss).toHaveBeenCalledOnce()
  expect(resizeObservers[0].disconnect).toHaveBeenCalledOnce()
  expect(reducedMotion.listeners.size).toBe(0)
  expect(host.querySelector('canvas')).toBeNull()

  pointer('pointermove', 0, 0)
  expect(frames.size).toBe(0)
})

test('the reveal looks over a foggy ground and turns toward the pointer', () => {
  const mounted = mountReveal(host, true)!
  runFrames(16)
  const still = lastFrame()
  expect(still.fov).toBe(65)
  expect(still.position).toEqual({ x: 0, y: 9, z: 0 })
  expect(still.rotation.x).toBeCloseTo(-0.38)
  expect(still.scene.fog).not.toBeNull()

  pointer('pointermove', 800, 0)
  settle(16)
  const turned = lastFrame().rotation
  expect(turned.x).toBeCloseTo(-0.38 + 0.07, 3)
  expect(turned.y).toBeCloseTo(-0.16, 3)

  // The reveal has no entrance to travel through: the camera stays put.
  mounted.enter(100)
  runFrames(10_000)
  expect(lastFrame().position).toEqual({ x: 0, y: 9, z: 0 })
  mounted.dispose()
  expect(frames.size).toBe(0)
  expect(renderers[0].dispose).toHaveBeenCalledOnce()
})

test('the reveal orb floats and pulses, and holds still with reduced motion', () => {
  const mounted = mountReveal(host, true)!
  runFrames(0)
  const orb = lastFrame().scene.children.find(
    (child) => (child as { geometry?: { type?: string } }).geometry?.type === 'SphereGeometry',
  )!
  expect(orb.position.z).toBe(-13)

  const samples = [0, 600, 1200, 1800].map((time) => {
    runFrames(time)
    return { y: orb.position.y, scale: orb.scale.x }
  })
  for (const { y, scale } of samples) {
    expect(y).toBeGreaterThanOrEqual(5.6 - 0.35)
    expect(y).toBeLessThanOrEqual(5.6 + 0.35)
    expect(scale).toBeGreaterThanOrEqual(1)
    expect(scale).toBeLessThanOrEqual(1.3)
  }
  expect(new Set(samples.map(({ y }) => y)).size).toBeGreaterThan(1)
  // The orb keeps animating, so the scene keeps asking for frames.
  expect(frames.size).toBe(1)

  reducedMotion.matches = true
  for (const listener of reducedMotion.listeners) listener()
  settle(2000)
  const frozen = { y: orb.position.y, scale: orb.scale.x }
  runFrames(5000)
  expect({ y: orb.position.y, scale: orb.scale.x }).toEqual(frozen)
  expect(frames.size).toBe(0)

  const geometry = (orb as unknown as { geometry: { dispose(): void } }).geometry
  const release = vi.spyOn(geometry, 'dispose')
  mounted.dispose()
  expect(release).toHaveBeenCalledOnce()
})

test('the reveal paints a smaller ground texture on narrow screens', () => {
  vi.stubGlobal('innerWidth', 400)
  const created: HTMLCanvasElement[] = []
  const createElement = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    const element = createElement(tag)
    if (element instanceof HTMLCanvasElement) created.push(element)
    return element
  })

  mountReveal(host, false)!.dispose()
  expect(created.map(({ width }) => width)).toContain(2048)
})

test('the reveal fails to mount without a 2D canvas for its ground', () => {
  contexts['2d'] = false
  expect(() => mountReveal(host, true)).toThrow('Canvas is unavailable')
})

type Card = Mesh<PlaneGeometry, MeshBasicMaterial>

/** Rebuilds the camera of the last drawn frame to find where things appear on screen. */
function screenOf(point: Vector3) {
  const frame = lastFrame()
  const camera = new PerspectiveCamera(frame.fov, host.clientWidth / host.clientHeight, 0.1, 400)
  camera.rotation.order = 'YXZ'
  camera.position.set(frame.position.x, frame.position.y, frame.position.z)
  camera.rotation.set(frame.rotation.x, frame.rotation.y, 0)
  camera.updateMatrixWorld()
  const ndc = point.clone().project(camera)
  return { x: (ndc.x + 1) / 2 * host.clientWidth, y: (1 - ndc.y) / 2 * host.clientHeight }
}

function clickScene(at: { x: number; y: number }) {
  host.querySelector('canvas')!.dispatchEvent(new MouseEvent('click', { clientX: at.x, clientY: at.y, bubbles: true }))
}

function orbOf(scene: Scene) {
  return scene.children.find((child) => (child as Mesh).geometry?.type === 'SphereGeometry') as Mesh | undefined
}

function cardsOf(scene: Scene) {
  return scene.children.filter((child) => (child as Mesh).geometry?.type === 'PlaneGeometry' && child.rotation.x === 0) as Card[]
}

function labels() {
  return [...host.querySelectorAll<HTMLElement>('.museum-discovery__label')]
}

/** The label's projected screen position and scale, read back from its transform. */
function labelPlacement(label: HTMLElement) {
  const [, x, y, scale] = /translate\((.+)px,(.+)px\) scale\((.+)\)/.exec(label.style.transform)!.map(Number)
  return { x, y, scale }
}

/** Deterministic Math.random so card layouts are reproducible. */
function seedRandom() {
  let seed = 42
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
}

/** Textures resolve at once, as if every archive image had loaded. */
function loadTexturesNow() {
  const loaded: { url: string; texture: Texture<HTMLImageElement> }[] = []
  vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((url, onLoad) => {
    const texture = new Texture<HTMLImageElement>()
    loaded.push({ url, texture })
    onLoad?.(texture)
    return texture
  })
  return loaded
}

/** Mounts the reveal and clicks its orb, returning the revealed scene. */
function revealCards(onCardSelect = vi.fn(), at = 1000) {
  vi.spyOn(performance, 'now').mockReturnValue(at)
  const mounted = mountReveal(host, true, { onCardSelect })!
  runFrames(at)
  const scene = lastFrame().scene
  clickScene(screenOf(orbOf(scene)!.position))
  return { mounted, scene, onCardSelect }
}

test('pointing at the orb shows a pointer cursor, and clicking beside it does nothing', () => {
  const mounted = mountReveal(host, true)!
  runFrames(500)
  const scene = lastFrame().scene
  const orb = orbOf(scene)!

  pointer('pointermove', ...Object.values(screenOf(orb.position)) as [number, number])
  runFrames(516)
  expect(host.style.cursor).toBe('pointer')

  pointer('pointermove', 20, 380)
  runFrames(532)
  expect(host.style.cursor).toBe('')

  clickScene({ x: 20, y: 380 })
  expect(orbOf(scene)).toBe(orb)
  expect(labels()).toHaveLength(0)
  mounted.dispose()
})

test('clicking the orb replaces it with nine archive cards that fade in with their captions', () => {
  seedRandom()
  const loaded = loadTexturesNow()
  const { mounted, scene } = revealCards()

  expect(orbOf(scene)).toBeUndefined()
  const cards = cardsOf(scene)
  expect(cards).toHaveLength(9)
  expect(loaded.map(({ url }) => url)).toEqual([
    '/images/discovery/image1.jpg', '/images/discovery/image2.webp', '/images/discovery/image3.jpg',
    '/images/discovery/image4.jpg', '/images/discovery/image5.jpg', '/images/discovery/image6.jpg',
    '/images/discovery/image7.jpg', '/images/discovery/image8.jpg', '/images/discovery/image9.jpg',
  ])
  cards.forEach((card, index) => {
    expect(card.material.map).toBe(loaded[index].texture)
    expect(card.material.color.getHex()).toBe(0xffffff)
  })

  // Captions are text nodes for prospective archives, framed in blue, their years still hidden.
  const captions = labels()
  expect(captions.map((label) => label.querySelector('.title')!.textContent)).toContain('CRISPR-Cas9')
  const crispr = captions[1]
  expect(crispr.className).toBe('museum-discovery__label future')
  expect(crispr.querySelector('.meta')!.textContent).toBe('2029Scénario prospectif')
  expect(crispr.querySelector('.year')!.classList.contains('is-shown')).toBe(false)
  for (const card of cards) {
    expect(((card.children[0] as LineSegments).material as LineBasicMaterial).color.getHex()).toBe(0x5bb6d0)
  }

  // Cards appear one after another, then settle at a slightly translucent rest.
  runFrames(1000)
  expect(cards[0].material.opacity).toBe(0)
  runFrames(1300)
  expect(cards[0].material.opacity).toBeCloseTo(0.5 * 0.88)
  expect(cards[8].material.opacity).toBe(0)
  expect(Number(captions[0].style.opacity)).toBeCloseTo(cards[0].material.opacity)
  runFrames(9100)
  for (const card of cards) expect(card.material.opacity).toBeCloseTo(0.88)

  // Each caption is pinned under its card's lower-left corner.
  runFrames(9116)
  cards.forEach((card, index) => {
    const anchor = screenOf(new Vector3(card.position.x - 1.7, card.position.y - 1.3, card.position.z))
    const placed = labelPlacement(captions[index])
    expect(placed.x).toBeCloseTo(anchor.x, 3)
    expect(placed.y).toBeCloseTo(anchor.y, 3)
    expect(placed.scale).toBeCloseTo(Math.min(1.2, 11 / -card.position.z))
  })

  // The cards keep the scene animating.
  expect(frames.size).toBe(1)
  mounted.dispose()
})

test('the cards drift, bob and turn every frame', () => {
  seedRandom()
  const { mounted, scene } = revealCards()
  const cards = cardsOf(scene)
  runFrames(5000)
  const before = cards.map(({ position, rotation }) => ({ x: position.x, y: position.y, turn: rotation.y }))
  runFrames(5600)
  cards.forEach((card, index) => {
    expect(card.position.x).not.toBe(before[index].x)
    expect(card.position.y).not.toBe(before[index].y)
    expect(card.rotation.y).not.toBe(before[index].turn)
    expect(Math.abs(card.rotation.y)).toBeLessThanOrEqual(0.08)
  })
  mounted.dispose()
})

test('on a narrow screen the cards are held inside the view and bounce off its edges', () => {
  seedRandom()
  const { mounted, scene } = revealCards()
  setSize(200, 800)
  resizeObservers[0].callback()
  let time = 1000
  for (let count = 0; count < 120; count++) runFrames(time += 16)

  // The frustum is narrower than a card, so every card is pulled back to the centre line.
  for (const card of cardsOf(scene)) expect(Math.abs(card.position.x)).toBeCloseTo(0, 6)
  mounted.dispose()
})

test('hovering a card stops it, enlarges it and shows it fully opaque', () => {
  seedRandom()
  const { mounted, scene } = revealCards()
  const cards = cardsOf(scene)
  // Wait until every card has faded in, whichever one ends up in front.
  let time = 30000
  runFrames(time)
  const front = cards.reduce((best, card) => (card.position.z > best.position.z ? card : best))

  // The camera turns toward the pointer, so re-aim at the card until it is hovered.
  for (let count = 0; count < 5; count++) {
    const at = screenOf(front.position)
    pointer('pointermove', at.x, at.y)
    runFrames(time += 16)
  }
  expect(host.style.cursor).toBe('pointer')
  const heldX = front.position.x
  for (let count = 0; count < 40; count++) runFrames(time += 16)
  expect(front.position.x).toBe(heldX)
  expect(front.scale.x).toBeCloseTo(1.06, 3)
  expect(front.material.opacity).toBe(1)
  expect(cards.filter((card) => card !== front).every((card) => card.scale.x === 1)).toBe(true)

  pointer('pointermove', 1, 1)
  for (let count = 0; count < 40; count++) runFrames(time += 16)
  expect(host.style.cursor).toBe('')
  expect(front.scale.x).toBeCloseTo(1, 3)
  expect(front.material.opacity).toBeCloseTo(0.88)
  mounted.dispose()
})

test('clicking a card selects its archive and pauses the cards until the popup resumes them', () => {
  seedRandom()
  const { mounted, scene, onCardSelect } = revealCards()
  const cards = cardsOf(scene)
  let time = 5000
  runFrames(time)

  // Empty space selects nothing.
  clickScene({ x: 1, y: 1 })
  expect(onCardSelect).not.toHaveBeenCalled()

  const front = cards.reduce((best, card) => (card.position.z > best.position.z ? card : best))
  const index = cards.indexOf(front)
  const title = labels()[index].querySelector('.title')!.textContent
  clickScene(screenOf(front.position))
  expect(onCardSelect).toHaveBeenCalledOnce()
  expect(onCardSelect.mock.calls[0][0]).toMatchObject({ title, image: expect.stringMatching(/^\/images\/discovery\/image\d\./) })
  expect(onCardSelect.mock.calls[0][0]).toEqual(expect.objectContaining({
    year: expect.any(Number), future: expect.any(Boolean), domain: expect.any(String),
    countries: expect.any(String), brief: expect.any(String), impact: expect.any(String),
  }))
  expect(host.style.cursor).toBe('')

  // While paused nothing drifts, hovers or can be selected again.
  const held = cards.map(({ position }) => position.x)
  const at = screenOf(front.position)
  pointer('pointermove', at.x, at.y)
  for (let count = 0; count < 20; count++) runFrames(time += 16)
  expect(cards.map(({ position }) => position.x)).toEqual(held)
  expect(host.style.cursor).toBe('')
  clickScene(screenOf(front.position))
  expect(onCardSelect).toHaveBeenCalledOnce()

  window.dispatchEvent(new Event('museum:discovery-resume'))
  pointer('pointermove', 1, 1)
  for (let count = 0; count < 20; count++) runFrames(time += 16)
  expect(cards.map(({ position }) => position.x)).not.toEqual(held)
  mounted.dispose()
})

test('clicks on controls above the scene never pick a card behind them', () => {
  const onCardSelect = vi.fn()
  const mounted = mountReveal(host, true, { onCardSelect })!
  runFrames(500)
  const button = document.createElement('button')
  main.append(button)
  const at = screenOf(orbOf(lastFrame().scene)!.position)
  button.dispatchEvent(new MouseEvent('click', { clientX: at.x, clientY: at.y, bubbles: true }))
  expect(orbOf(lastFrame().scene)).toBeDefined()
  mounted.dispose()
})

test('a passive reveal ignores clicks', () => {
  const mounted = mountReveal(host, false)!
  runFrames(500)
  clickScene(screenOf(orbOf(lastFrame().scene)!.position))
  expect(orbOf(lastFrame().scene)).toBeDefined()
  mounted.dispose()
})

test('a click with an empty host is ignored', () => {
  const mounted = mountReveal(host, true)!
  runFrames(500)
  const at = screenOf(orbOf(lastFrame().scene)!.position)
  host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect
  clickScene(at)
  expect(orbOf(lastFrame().scene)).toBeDefined()
  mounted.dispose()
})

test('with reduced motion the cards open as a still grid that is redrawn and still selectable', () => {
  reducedMotion.matches = true
  const onCardSelect = vi.fn()
  const mounted = mountReveal(host, true, { onCardSelect })!
  settle(0)
  const scene = lastFrame().scene
  clickScene(screenOf(orbOf(scene)!.position))

  // No animation loop runs, so the click itself asks for the new frame.
  expect(frames.size).toBe(1)
  settle(100)
  expect(orbOf(scene)).toBeUndefined()
  const cards = cardsOf(scene)
  expect(cards.map(({ position }) => [position.x, position.y, position.z])).toEqual([
    [-4.2, 2.5, -12], [0, 2.5, -12], [4.2, 2.5, -12],
    [-4.2, 5.5, -12], [0, 5.5, -12], [4.2, 5.5, -12],
    [-4.2, 8.5, -12], [0, 8.5, -12], [4.2, 8.5, -12],
  ])
  for (const card of cards) expect(card.material.opacity).toBe(0.88)
  labels().forEach((label, index) => {
    const card = cards[index]
    expect(label.style.opacity).toBe('0.88')
    const anchor = screenOf(new Vector3(card.position.x - 1.7, card.position.y - 1.3, -12))
    const placed = labelPlacement(label)
    expect(placed.x).toBeCloseTo(anchor.x, 3)
    expect(placed.y).toBeCloseTo(anchor.y, 3)
    expect(placed.scale).toBe(1)
  })
  expect(frames.size).toBe(0)

  clickScene(screenOf(cards[4].position))
  expect(onCardSelect).toHaveBeenCalledWith(expect.objectContaining({ title: 'Dôme mycélien porteur', year: 2035, future: true }))
  mounted.dispose()
})

test('disposing the revealed scene releases every card, texture, caption and listener', () => {
  seedRandom()
  const loaded = loadTexturesNow()
  const removed = vi.spyOn(window, 'removeEventListener')
  const { mounted, scene } = revealCards()
  const cards = cardsOf(scene)
  const releases = cards.flatMap((card) => {
    const edge = card.children[0] as LineSegments
    return [card.geometry, card.material, edge.geometry, edge.material as LineBasicMaterial]
      .map((resource) => vi.spyOn(resource as { dispose(): void }, 'dispose'))
  })
  const textures = loaded.map(({ texture }) => vi.spyOn(texture, 'dispose'))

  mounted.dispose()
  for (const release of [...releases, ...textures]) expect(release).toHaveBeenCalledOnce()
  for (const type of ['resume', 'finale', 'reveal']) {
    expect(removed).toHaveBeenCalledWith(`museum:discovery-${type}`, expect.any(Function))
  }
  expect(host.querySelector('.museum-discovery__labels')).toBeNull()
  expect(labels()).toHaveLength(0)
})

/** Counts window events of `type` until `stop` is called. */
function listen(type: string) {
  const heard = vi.fn()
  window.addEventListener(type, heard)
  return { heard, stop: () => window.removeEventListener(type, heard) }
}

function shownYears() {
  return labels().filter((label) => label.querySelector('.year')!.classList.contains('is-shown'))
    .map((label) => label.querySelector('.year')!.textContent)
}

test('the cards enter one after another, each a beat after the previous one', () => {
  seedRandom()
  const { mounted, scene } = revealCards()
  const cards = cardsOf(scene)

  // The orb was clicked at 1 s; card i starts a 0.6 s fade-in at 1 + 0.35 i s.
  cards.forEach((card, index) => {
    runFrames((1 + index * 0.35 + 0.3) * 1000)
    expect(card.material.opacity).toBeCloseTo(0.5 * 0.88)
    for (const later of cards.slice(index + 1)) expect(later.material.opacity).toBe(0)
  })
  mounted.dispose()
})

test('once every card is in, the years 2027 to 2046 light up one by one before Continuer is offered', () => {
  seedRandom()
  const ready = listen('museum:discovery-sequence-ready')
  const { mounted } = revealCards()

  // The last card (born at 3.8 s) is not fully in yet.
  runFrames(4300)
  expect(shownYears()).toEqual([])
  // Every card is in: the first year waits a short beat.
  runFrames(4500)
  runFrames(4800)
  expect(shownYears()).toEqual([])

  const years = ['2027', '2029', '2031', '2033', '2035', '2038', '2041', '2044', '2046']
  years.forEach((_, index) => {
    const time = 4900 + index * 600
    runFrames(time)
    expect(shownYears()).toEqual(years.slice(0, index + 1))
    // Between two beats nothing new appears.
    if (index < years.length - 1) {
      runFrames(time + 300)
      expect(shownYears()).toHaveLength(index + 1)
    }
  })
  expect(ready.heard).not.toHaveBeenCalled()

  runFrames(9800)
  expect(ready.heard).toHaveBeenCalledOnce()
  runFrames(9900)
  runFrames(20000)
  expect(ready.heard).toHaveBeenCalledOnce()
  ready.stop()
  mounted.dispose()
})

test('skipping a running reveal shows all years and announces readiness only once', () => {
  seedRandom()
  const ready = listen('museum:discovery-sequence-ready')
  const { mounted, scene } = revealCards()
  const skip = () => window.dispatchEvent(new Event('museum:discovery-skip'))

  expect(shownYears()).toEqual([])
  skip()
  expect(shownYears()).toEqual(['2027', '2029', '2031', '2033', '2035', '2038', '2041', '2044', '2046'])
  expect(cardsOf(scene).every((card) => card.material.opacity === 0.88)).toBe(true)
  skip()
  runFrames(20000)
  expect(ready.heard).toHaveBeenCalledOnce()

  ready.stop()
  mounted.dispose()
})

test('the finale clears the cards and brings the orb back blue, trembling and pulsing', () => {
  seedRandom()
  const loaded = loadTexturesNow()
  const ready = listen('museum:discovery-sequence-ready')
  const { mounted, scene, onCardSelect } = revealCards()
  const cards = cardsOf(scene)
  runFrames(5000)
  const releases = cards.map((card) => vi.spyOn(card.material, 'dispose'))
  const textures = loaded.map(({ texture }) => vi.spyOn(texture, 'dispose'))

  window.dispatchEvent(new Event('museum:discovery-finale'))
  expect(cardsOf(scene)).toHaveLength(0)
  expect(labels()).toHaveLength(0)
  for (const release of [...releases, ...textures]) expect(release).toHaveBeenCalledOnce()
  const orb = orbOf(scene)! as Mesh<PlaneGeometry, MeshBasicMaterial>
  expect(orb.material.color.getHex()).toBe(0x7fdcff)

  // Every frame the orb shakes sideways and beats faster than before.
  for (const time of [6000, 6016, 6250]) {
    runFrames(time)
    const seconds = time / 1000
    expect(orb.position.x).toBeCloseTo(Math.cos(seconds * 23) * 0.025)
    expect(orb.position.y).toBeCloseTo(5.6 + Math.sin(seconds * 1.4) * 0.35 + Math.sin(seconds * 18) * 0.03)
    expect(orb.scale.x).toBeCloseTo(1.15 + Math.sin(seconds * 1.8) * 0.15)
  }
  expect(frames.size).toBe(1)

  // Pointing at the blue orb shows a pointer, clicking it heads for the maps
  // without bringing any card back, and a second finale changes nothing.
  const goMaps = listen('museum:discovery-go-maps')
  clickScene({ x: 1, y: 1 })
  expect(goMaps.heard).not.toHaveBeenCalled()
  const at = screenOf(orb.position)
  pointer('pointermove', at.x, at.y)
  runFrames(6266)
  expect(host.style.cursor).toBe('pointer')
  clickScene(screenOf(orb.position))
  expect(goMaps.heard).toHaveBeenCalledOnce()
  goMaps.stop()
  expect(cardsOf(scene)).toHaveLength(0)
  expect(onCardSelect).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('museum:discovery-finale'))
  expect(scene.children.filter((child) => child === orb)).toHaveLength(1)

  // With no cards left, the sequence never reports itself ready.
  runFrames(30000)
  expect(ready.heard).not.toHaveBeenCalled()
  ready.stop()
  mounted.dispose()
})

test('the orb stays white and level before the finale', () => {
  const mounted = mountReveal(host, true)!
  runFrames(6000)
  const orb = orbOf(lastFrame().scene)! as Mesh<PlaneGeometry, MeshBasicMaterial>
  expect(orb.position.x).toBe(0)
  expect(orb.scale.x).toBeCloseTo(1.15 + Math.sin(6 * 1.1) * 0.15)
  expect(orb.material.color.getHex()).toBe(0xdce7f0)
  mounted.dispose()
})

test('with reduced motion every year shows at once and the finale draws a still blue orb', () => {
  reducedMotion.matches = true
  const ready = listen('museum:discovery-sequence-ready')
  const mounted = mountReveal(host, true)!
  settle(0)
  const scene = lastFrame().scene
  clickScene(screenOf(orbOf(scene)!.position))
  settle(100)

  expect(shownYears()).toHaveLength(9)
  expect(ready.heard).toHaveBeenCalledOnce()

  window.dispatchEvent(new Event('museum:discovery-finale'))
  // No loop runs, so the finale asks for exactly one frame and stops.
  expect(frames.size).toBe(1)
  settle(200)
  expect(frames.size).toBe(0)
  expect(lastFrame().scene).toBe(scene)
  expect(cardsOf(scene)).toHaveLength(0)
  const orb = orbOf(scene)! as Mesh<PlaneGeometry, MeshBasicMaterial>
  expect(orb.material.color.getHex()).toBe(0x7fdcff)
  expect(orb.scale.x).toBe(1)
  expect([orb.position.x, orb.position.y, orb.position.z]).toEqual([0, 5.6, -13])
  ready.stop()
  mounted.dispose()
})

test('an interactive reveal announces itself and opens from the keyboard reveal event once', () => {
  const live = listen('museum:discovery-scene-ready')
  const mounted = mountReveal(host, true)!
  expect(live.heard).toHaveBeenCalledOnce()
  runFrames(500)
  const scene = lastFrame().scene

  window.dispatchEvent(new Event('museum:discovery-reveal'))
  expect(orbOf(scene)).toBeUndefined()
  expect(cardsOf(scene)).toHaveLength(9)
  // The animated reveal keeps its frame loop running.
  expect(frames.size).toBe(1)

  window.dispatchEvent(new Event('museum:discovery-reveal'))
  expect(cardsOf(scene)).toHaveLength(9)
  expect(labels()).toHaveLength(9)
  live.stop()
  mounted.dispose()
})

test('a passive reveal neither announces itself nor opens from the reveal event', () => {
  const live = listen('museum:discovery-scene-ready')
  const mounted = mountReveal(host, false)!
  runFrames(500)
  window.dispatchEvent(new Event('museum:discovery-reveal'))
  expect(live.heard).not.toHaveBeenCalled()
  expect(orbOf(lastFrame().scene)).toBeDefined()
  expect(labels()).toHaveLength(0)
  live.stop()
  mounted.dispose()
})

test('images that arrive after their card is gone are released, not applied', () => {
  const pending: { texture: Texture<HTMLImageElement>; onLoad: (texture: Texture<HTMLImageElement>) => void }[] = []
  vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((_url, onLoad) => {
    const texture = new Texture<HTMLImageElement>()
    pending.push({ texture, onLoad: onLoad! })
    return texture
  })
  const { mounted, scene } = revealCards()
  const cards = cardsOf(scene)

  // The first image arrives in time; the rest only after the finale.
  pending[0].onLoad(pending[0].texture)
  expect(cards[0].material.map).toBe(pending[0].texture)
  window.dispatchEvent(new Event('museum:discovery-finale'))
  for (const { texture, onLoad } of pending.slice(1)) {
    const release = vi.spyOn(texture, 'dispose')
    onLoad(texture)
    expect(release).toHaveBeenCalledOnce()
  }
  for (const card of cards.slice(1)) expect(card.material.map).toBeNull()
  mounted.dispose()
})

test('disposing mid-sequence stops every frame and ignores later sequence events', () => {
  seedRandom()
  const ready = listen('museum:discovery-sequence-ready')
  const { mounted, scene } = revealCards()
  runFrames(5000)
  expect(frames.size).toBe(1)

  mounted.dispose()
  expect(frames.size).toBe(0)
  window.dispatchEvent(new Event('museum:discovery-finale'))
  window.dispatchEvent(new Event('museum:discovery-reveal'))
  expect(frames.size).toBe(0)
  expect(orbOf(scene)).toBeUndefined()
  expect(ready.heard).not.toHaveBeenCalled()
  ready.stop()
})
