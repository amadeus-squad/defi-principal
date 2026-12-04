import type { PerspectiveCamera, Scene } from 'three'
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
