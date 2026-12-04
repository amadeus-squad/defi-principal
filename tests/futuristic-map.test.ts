import { Line, Points, Sprite, Texture } from 'three'
import type { LineDashedMaterial, PerspectiveCamera, PointsMaterial, Scene, SpriteMaterial } from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { sampleAchievements } from '../src/app/fixtures'
import type { FilterKind } from '../src/app/contracts'
import { navigationGroups } from '../src/navigation/groups'
import { countryAngles, mountFuturisticMap } from '../src/scenes/map/futuristicMapScene'
import type { MapExhibit } from '../src/scenes/map/futuristicMapScene'

// jsdom has no WebGL: replace the renderer with a recorder and keep the rest of Three.js real.
const { FakeRenderer, renderers } = vi.hoisted(() => {
  const renderers: InstanceType<typeof FakeRenderer>[] = []

  class FakeRenderer {
    readonly frames: { scene: Scene; z: number }[] = []
    camera: PerspectiveCamera | null = null
    setPixelRatio = vi.fn()
    setSize = vi.fn()
    dispose = vi.fn()
    forceContextLoss = vi.fn()

    constructor() {
      renderers.push(this)
    }

    render(scene: Scene, camera: PerspectiveCamera) {
      this.camera = camera
      this.frames.push({ scene, z: camera.position.z })
    }
  }

  return { FakeRenderer, renderers }
})

vi.mock('three', async (importOriginal) => ({
  ...await importOriginal<typeof import('three')>(),
  WebGLRenderer: FakeRenderer,
}))

const exhibits: MapExhibit[] = sampleAchievements.map(({ id, title, year, countries, category, kind }) => ({
  id,
  title,
  year,
  countries,
  category,
  prospective: kind === 'prospective',
}))

let frames: Map<number, FrameRequestCallback>
let nextFrame: number
let now: number
let reducedMotion: boolean
let webgl: boolean
let main: HTMLElement
let host: HTMLDivElement
let resize: () => void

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

function mount(kind: FilterKind, onPick = vi.fn()) {
  const mounted = mountFuturisticMap(host, { kind, groups: navigationGroups(kind, sampleAchievements), exhibits, onPick })!
  runFrames()
  return { mounted, onPick, scene: renderers.at(-1)!.frames.at(-1)!.scene }
}

function content(scene: Scene) {
  return scene.children[0]
}

function labels() {
  return [...host.querySelectorAll<HTMLElement>('.fmap__lb')]
}

function label(text: string) {
  const found = labels().find((element) => element.textContent === text)
  expect(found, text).toBeDefined()
  return found!
}

/** Where a label's node sits on screen, read back from its transform minus its offset. */
function nodeAt(text: string, [dx, dy] = [10, -6]) {
  const [, x, y] = /translate\((.+)px,(.+)px\)/.exec(label(text).style.transform)!.map(Number)
  return { x: x - dx, y: y - dy }
}

function click(at: { x: number; y: number }) {
  host.querySelector('canvas')!.dispatchEvent(new MouseEvent('click', { clientX: at.x, clientY: at.y, bubbles: true }))
}

function pointer(type: string, target: EventTarget, clientX: number, clientY: number) {
  target.dispatchEvent(new MouseEvent(type, { clientX, clientY, bubbles: true }))
}

function halo(scene: Scene) {
  return content(scene).children.at(-1) as Sprite
}

/** The selection halo's position on screen, as the last frame drew it. */
function haloOnScreen(scene: Scene) {
  const point = content(scene).localToWorld(halo(scene).position.clone()).project(renderers.at(-1)!.camera!)
  return { x: (point.x + 1) / 2 * host.clientWidth, y: (1 - point.y) / 2 * host.clientHeight }
}

beforeEach(() => {
  renderers.length = 0
  frames = new Map()
  nextFrame = 1
  now = 0
  reducedMotion = false
  webgl = true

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
    return { beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn() } as unknown as CanvasRenderingContext2D
  } as typeof HTMLCanvasElement.prototype.getContext)

  main = document.createElement('main')
  host = document.createElement('div')
  main.append(host)
  document.body.append(main)
  setSize(1200, 600)
})

afterEach(() => {
  main.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('nothing mounts when the browser refuses a WebGL 2 context', () => {
  webgl = false
  expect(mountFuturisticMap(host, { kind: 'pays', groups: [], exhibits, onPick: vi.fn() })).toBeUndefined()
  expect(host.querySelector('.fmap__labels')).toBeNull()
})

test('countries are placed from their equirectangular map position', () => {
  const france = countryAngles('FR')!
  expect(france.lat * 180 / Math.PI).toBeCloseTo(44.03, 1)
  expect(france.lon * 180 / Math.PI).toBeCloseTo(2.56, 1)
  expect(countryAngles('ZZ')).toBeNull()
})

test('the globe marks every catalogue country, skips unknown ones and is grabbed to turn', () => {
  const groups = [...navigationGroups('pays', sampleAchievements), { value: 'ZZ', label: 'Nulle part', total: 1, prospective: 0 }]
  const mounted = mountFuturisticMap(host, { kind: 'pays', groups, exhibits, onPick: vi.fn() })!
  runFrames()

  expect(labels().map((element) => element.textContent)).toEqual(['Belgique', 'France', 'Islande', 'Japon', 'Portugal', 'Sénégal'])
  // Portugal only holds a prospective exhibit.
  expect(label('Portugal').className).toBe('fmap__lb pro')
  expect(label('France').className).toBe('fmap__lb')
  expect(host.style.cursor).toBe('grab')
  expect(host.querySelector('canvas')).not.toBeNull()
  mounted.dispose()
})

test('selecting a country lights its halo and turns the globe toward it', () => {
  const { mounted, scene } = mount('pays')
  expect(halo(scene).visible).toBe(false)

  mounted.select('JP')
  expect(halo(scene).visible).toBe(true)
  runFrames(200)
  const japan = countryAngles('JP')!
  expect(content(scene).rotation.y).toBeCloseTo(-japan.lon, 2)
  expect(content(scene).rotation.x).toBeCloseTo(japan.lat * 0.75, 2)
  // Japan now faces the camera while Portugal is on the far side, dimmed.
  expect(label('Japon').style.opacity).toBe('1')
  expect(label('Portugal').style.opacity).toBe('0.1')
  mounted.dispose()
})

test('with reduced motion the globe snaps to the selected country', () => {
  reducedMotion = true
  const { mounted, scene } = mount('pays')
  mounted.select('IS')
  runFrames()
  expect(content(scene).rotation.y).toBeCloseTo(-countryAngles('IS')!.lon)
  expect(frames.size).toBe(0)
  mounted.dispose()
})

test('selecting a value that is not on the map changes nothing', () => {
  const { mounted, scene } = mount('pays')
  mounted.select('ZZ')
  expect(halo(scene).visible).toBe(false)
  expect(frames.size).toBe(1)
  mounted.dispose()
})

test('clicking a country picks it, and clicking empty space or a hidden country does not', () => {
  const { mounted, onPick } = mount('pays')
  mounted.select('FR')
  runFrames(200)

  click(nodeAt('France'))
  expect(onPick).toHaveBeenCalledWith('FR')
  click({ x: 5, y: 5 })
  expect(onPick).toHaveBeenCalledTimes(1)
  // Japan is behind the globe: its point on screen picks nothing.
  click(nodeAt('Japon'))
  expect(onPick).toHaveBeenCalledTimes(1)
  mounted.dispose()
})

test('dragging turns the globe with inertia, and the click ending a drag picks nothing', () => {
  const { mounted, onPick, scene } = mount('pays')
  mounted.select('FR')
  runFrames(200)
  const start = nodeAt('France')
  const before = content(scene).rotation.y

  pointer('pointerdown', host, start.x, start.y)
  pointer('pointermove', window, start.x + 3, start.y)
  expect(content(scene).rotation.y).toBe(before)
  pointer('pointermove', window, start.x + 60, start.y + 2000)
  runFrames()
  const turned = content(scene).rotation.y
  expect(turned).toBeGreaterThan(before)
  expect(content(scene).rotation.x).toBe(1.2)
  // While held, the globe stays where the pointer left it.
  runFrames(3)
  expect(content(scene).rotation.y).toBe(turned)
  pointer('pointerup', window, start.x + 60, start.y)
  click(start)
  expect(onPick).not.toHaveBeenCalled()

  // Released, it keeps spinning a little and slows down.
  runFrames()
  expect(content(scene).rotation.y).toBeGreaterThan(turned)

  // A plain press and release is a click again.
  const pressAt = nodeAt('France')
  pointer('pointerdown', host, pressAt.x, pressAt.y)
  pointer('pointerup', window, pressAt.x, pressAt.y)
  pointer('pointermove', window, 0, 0)
  click(pressAt)
  expect(onPick).toHaveBeenCalledWith('FR')
  mounted.dispose()
})

test('the years sit on a wave around the present, older years dim and future ones blue', () => {
  const { mounted, onPick, scene } = mount('annee')

  expect(labels().map((element) => element.textContent)).toEqual(['2026 · présent', '2012', '2018', '2021', '2024', '2040'])
  expect(label('2012').className).toBe('fmap__lb dim')
  expect(label('2040').className).toBe('fmap__lb pro')
  expect(host.style.cursor).toBe('')
  expect(content(scene).rotation.y).toBe(0)

  click(nodeAt('2021', [-10, 12]))
  expect(onPick).toHaveBeenCalledWith('2021')
  mounted.dispose()
})

test('scrolling over the years steps to the next or previous one, at most every 260 ms', () => {
  const { mounted, onPick } = mount('annee')
  const wheel = (deltaY: number) => host.dispatchEvent(new WheelEvent('wheel', { deltaY }))

  mounted.select('2040')
  wheel(1)
  expect(onPick).toHaveBeenLastCalledWith('2012')
  wheel(1)
  expect(onPick).toHaveBeenCalledTimes(1)
  now += 300
  mounted.select('2012')
  wheel(-1)
  expect(onPick).toHaveBeenLastCalledWith('2040')
  mounted.dispose()
})

test('scrolling elsewhere than the years, or over an empty timeline, does nothing', () => {
  const world = mount('pays')
  host.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }))
  expect(world.onPick).not.toHaveBeenCalled()
  world.mounted.dispose()

  const onPick = vi.fn()
  const empty = mountFuturisticMap(host, { kind: 'annee', groups: [], exhibits: [], onPick })!
  runFrames()
  host.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }))
  expect(onPick).not.toHaveBeenCalled()
  empty.dispose()
})

test('a theme constellation lights its links and spokes and names its exhibits when selected', () => {
  const { mounted, onPick, scene } = mount('categorie')
  const strokes = content(scene).children.filter((child): child is Line => child instanceof Line)
  const spokes = strokes.filter((stroke) => stroke.geometry.attributes.position.count === 2)
  const links = strokes.filter((stroke) => stroke.geometry.attributes.position.count > 2)
  const clouds = content(scene).children.filter((child): child is Points => child instanceof Points)

  expect(labels().filter((element) => element.textContent?.startsWith('0'))).toHaveLength(8)
  expect(label('01 · Santé').className).toBe('fmap__lb dim')
  expect(spokes).toHaveLength(6)
  expect(links).toHaveLength(9)

  mounted.select('sante')
  runFrames()
  expect(spokes.filter((spoke) => spoke.visible)).toHaveLength(1)
  // The centre (health) is linked to two other themes.
  expect(links.filter((link) => (link.material as LineDashedMaterial).opacity === 0.85)).toHaveLength(2)
  expect((clouds[0].material as PointsMaterial).opacity).toBe(1)
  expect((clouds[1].material as PointsMaterial).opacity).toBe(0.6)
  expect(label('2024 · Laboratoire mobile').style.opacity).toBe('1')
  expect(label('2040 · Navette côtière autonome').style.opacity).toBe('0')
  expect(label('2040 · Navette côtière autonome').className).toBe('fmap__lb pro')

  // A click on a constellation picks it; empty themes are drawn but cannot be picked.
  mounted.select('transports')
  runFrames()
  click(haloOnScreen(scene))
  expect(onPick).toHaveBeenCalledWith('transports')
  mounted.select('numerique-ia')
  expect(spokes.filter((spoke) => spoke.visible)).toHaveLength(1)
  mounted.dispose()
})

test('the theme names fall back to their key when the group is missing', () => {
  const mounted = mountFuturisticMap(host, { kind: 'categorie', groups: [], exhibits: [], onPick: vi.fn() })!
  runFrames()
  expect(label('03 · espace')).toBeDefined()
  mounted.dispose()
})

test('the framing pulls the camera back on narrow screens and moves the content aside on wide ones', () => {
  const { mounted, scene } = mount('categorie')
  const wide = renderers[0].frames.at(-1)!.z
  expect(content(scene).position.x).toBe(-0.9)

  setSize(400, 800)
  resize()
  runFrames()
  expect(renderers[0].frames.at(-1)!.z).toBeGreaterThan(wide)
  expect(content(scene).position.toArray()).toEqual([0, 0.9, 0])
  mounted.dispose()

  const world = mount('pays')
  expect(content(world.scene).position.toArray()).toEqual([0, 0.8, 0])
  world.mounted.dispose()
  const time = mount('annee')
  expect(content(time.scene).position.toArray()).toEqual([0, 0.4, 0])
  time.mounted.dispose()
})

test('the globe markers dim on the far side', () => {
  const { mounted, scene } = mount('pays')
  mounted.select('JP')
  runFrames(200)
  const marks = content(scene).children.filter((child): child is Sprite => child instanceof Sprite)
  const opacities = marks.map((mark) => (mark.material as SpriteMaterial).opacity)
  expect(opacities).toContain(0.25)
  expect(opacities).toContain(1)
  mounted.dispose()
})

test('the sprites still draw when the 2D canvas is unavailable', () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(((kind: string) => (kind === 'webgl2' ? {} : null)) as typeof HTMLCanvasElement.prototype.getContext)
  const { mounted, scene } = mount('annee')
  expect(halo(scene).material.map).toBeInstanceOf(Texture)
  mounted.dispose()
})

test('disposing releases every resource, label and listener', () => {
  const { mounted, onPick, scene } = mount('annee')
  const released: unknown[] = []
  scene.traverse((object) => {
    const { geometry, material } = object as Partial<{ geometry: { dispose(): void }; material: { dispose(): void; map?: Texture | null } }>
    if (geometry && !(object instanceof Sprite)) released.push(vi.spyOn(geometry, 'dispose'))
    if (material) released.push(vi.spyOn(material, 'dispose'))
  })
  const textures = new Set<Texture>()
  scene.traverse((object) => {
    const map = (object as Partial<{ material: { map?: Texture | null } }>).material?.map
    if (map) textures.add(map)
  })
  const textureReleases = [...textures].map((texture) => vi.spyOn(texture, 'dispose'))

  mounted.dispose()
  for (const release of [...released, ...textureReleases]) expect(release).toHaveBeenCalled()
  expect(textures.size).toBe(3)
  expect(host.querySelector('.fmap__labels')).toBeNull()
  expect(host.querySelector('canvas')).toBeNull()
  expect(renderers[0].dispose).toHaveBeenCalled()

  host.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }))
  pointer('pointermove', window, 10, 10)
  expect(onPick).not.toHaveBeenCalled()
  expect(frames.size).toBe(0)
})
