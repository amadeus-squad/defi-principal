import {
  ACESFilmicToneMapping,
  AmbientLight,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import type { Material, Object3D, PerspectiveCamera, Texture } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { mountCursorScene } from '../gate/cursorScene'

const RADIUS = 18
/** Clear space between the cards and the sphere wall. */
const WALL_GAP = 1.5
const IMAGE_DIST = RADIUS - WALL_GAP
/** Keeps the cards looking the same size from the centre whatever the radius. */
const S = IMAGE_DIST / 11.5
const LIGHT_SCALE = (RADIUS / 12) ** 2

const ORANGE = '#ff5a2a'
const TEAL = '#5fb7cf'
const INK = '#ece7dc'
const MUTED = '#8b9096'
const MONO = '"JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace'
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif'

const SMOKE_COUNT = 4500
const DUST_COUNT = 380
/** Share of a route transition covered per second. */
const TRANSITION_SPEED = 3.6
const WHEEL_THRESHOLD = 180
const WHEEL_COOLDOWN_MS = 350
const WHEEL_RESET_MS = 180
const FONT_WAIT_MS = 2500
const CAP_W = 1024
const CAP_H = 320
const CARD_HEIGHT = 3.4
/** Keys that walk the route: up goes to the next card, down to the previous one. */
const STEP_KEYS: Partial<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1 }

export interface RoomItem {
  id: string
  year: string
  /** Historical cards are small with an orange dot; prospective ones are bigger, teal, with brackets. */
  kind: 'historical' | 'prospective'
  label: string
  extra?: string
  tags?: readonly string[]
  title: string
  popupTag: string
  countries: string
  domain: string
  summary: string
  impact: string
  cta: string
  status: string
  image: string
}

/** A repeatable pseudo-random number in [0, 1) for card `index`. */
export function seeded(index: number, salt = 0) {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

function onCardSphere(y: number, theta: number) {
  const r = Math.sqrt(Math.max(0, IMAGE_DIST * IMAGE_DIST - y * y))
  return new Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r)
}

/**
 * Scatters `count` card positions on the sphere, away from its poles and from
 * each other, then orders them as a nearest-neighbour route.
 */
export function scatterOnSphere(count: number): Vector3[] {
  const yLimit = IMAGE_DIST * 0.65
  const minDistance = 9 * S
  const scattered: Vector3[] = []

  for (let index = 0; index < count; index++) {
    let placed: Vector3 | undefined
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      const candidate = onCardSphere(-yLimit + seeded(index, 1 + attempt * 7) * yLimit * 2, seeded(index, 2 + attempt * 13) * Math.PI * 2)
      if (!scattered.some((point) => point.distanceTo(candidate) < minDistance)) placed = candidate
    }
    // A crowded sphere still shows every card, even if some overlap.
    scattered.push(placed ?? onCardSphere(-yLimit + seeded(index, 1) * yLimit * 2, seeded(index, 2) * Math.PI * 2))
  }

  const route: Vector3[] = []
  const remaining = scattered.slice()
  let current = remaining.shift()
  while (current) {
    route.push(current)
    const from = current
    let best = -1
    let bestDistance = Infinity
    remaining.forEach((point, index) => {
      const distance = from.distanceToSquared(point)
      if (distance < bestDistance) {
        bestDistance = distance
        best = index
      }
    })
    current = best < 0 ? undefined : remaining.splice(best, 1)[0]
  }
  return route
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, context: canvas.getContext('2d') }
}

function trackedText(context: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  let at = x
  for (const character of text) {
    context.fillText(character, at, y)
    at += context.measureText(character).width + spacing
  }
  return at
}

function trackedWidth(context: CanvasRenderingContext2D, text: string, spacing: number) {
  let width = 0
  for (const character of text) width += context.measureText(character).width + spacing
  return width - spacing
}

function colorTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  // The renderer clamps this to what the GPU supports.
  texture.anisotropy = 16
  return texture
}

function nodeTexture() {
  const { canvas, context } = canvasOf(64, 64)
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.18, 'rgba(255,255,255,0.95)')
    gradient.addColorStop(0.3, 'rgba(255,255,255,0.25)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
  }
  return new CanvasTexture(canvas)
}

type CardSource = HTMLImageElement | HTMLCanvasElement

function placeholderCanvas(index: number) {
  const { canvas, context } = canvasOf(800, 560)
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 800, 560)
    gradient.addColorStop(0, '#1a2630')
    gradient.addColorStop(1, '#2a1a14')
    context.fillStyle = gradient
    context.fillRect(0, 0, 800, 560)
    context.fillStyle = 'rgba(255,255,255,0.25)'
    context.font = `500 40px ${MONO}`
    context.fillText(`IMAGE ${index + 1}`, 40, 520)
  }
  return canvas
}

/** Resolves with the image, or with a placeholder when it cannot be loaded. */
function loadImage(url: string, index: number) {
  return new Promise<CardSource>((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(placeholderCanvas(index))
    image.src = url
  })
}

function sourceSize(source: CardSource) {
  return source instanceof HTMLCanvasElement
    ? { width: source.width, height: source.height }
    : { width: source.naturalWidth, height: source.naturalHeight }
}

/** The image with an aged "plate" treatment: vignette, specks and a dark rough edge. */
function plateTexture(source: CardSource, prospective: boolean) {
  const size = sourceSize(source)
  const scale = Math.min(1, 1024 / size.width)
  const width = Math.round(size.width * scale)
  const height = Math.round(size.height * scale)
  const { canvas, context } = canvasOf(width, height)
  if (context) {
    context.drawImage(source, 0, 0, width, height)
    const vignette = context.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.75)
    vignette.addColorStop(0, 'rgba(0,0,0,0)')
    vignette.addColorStop(1, 'rgba(0,0,0,0.55)')
    context.fillStyle = vignette
    context.fillRect(0, 0, width, height)

    for (let speck = 0; speck < 900; speck++) {
      context.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`
      context.fillRect(Math.random() * width, Math.random() * height, 1 + Math.random() * 1.5, 1 + Math.random() * 1.5)
    }

    const edge = prospective ? 12 : 5
    context.strokeStyle = 'rgba(8,8,10,0.85)'
    context.lineWidth = edge
    context.strokeRect(edge / 2, edge / 2, width - edge, height - edge)
    context.strokeStyle = 'rgba(255,255,255,0.14)'
    context.lineWidth = 1.5
    context.strokeRect(edge + 1, edge + 1, width - edge * 2 - 2, height - edge * 2 - 2)
  }
  return { texture: colorTexture(canvas), aspect: width / height }
}

function prospectiveHeader(context: CanvasRenderingContext2D, item: RoomItem) {
  context.font = `500 124px ${DISPLAY}`
  context.fillStyle = TEAL
  context.fillText(item.year, 0, 112)
  const yearWidth = context.measureText(item.year).width

  context.save()
  context.strokeStyle = TEAL
  context.globalAlpha = 0.7
  context.lineWidth = 2
  context.setLineDash([2, 6])
  context.beginPath()
  context.moveTo(0, 134)
  context.lineTo(yearWidth, 134)
  context.stroke()
  context.restore()

  context.font = `500 21px ${MONO}`
  const x = yearWidth + 34
  const y = 40
  const width = trackedWidth(context, item.label, 3) + 64
  const height = 48
  context.save()
  context.strokeStyle = TEAL
  context.lineWidth = 2
  context.setLineDash([5, 4])
  context.strokeRect(x, y, width, height)
  context.restore()
  context.strokeStyle = TEAL
  context.lineWidth = 2
  context.beginPath()
  context.arc(x + 22, y + height / 2, 6, 0, Math.PI * 2)
  context.stroke()
  context.fillStyle = TEAL
  trackedText(context, item.label, x + 42, y + height / 2 + 7, 3)
  return 206
}

function historicalHeader(context: CanvasRenderingContext2D, item: RoomItem) {
  context.fillStyle = ORANGE
  context.beginPath()
  context.arc(10, 44, 9, 0, Math.PI * 2)
  context.fill()
  context.font = `500 26px ${MONO}`
  context.fillStyle = INK
  let x = trackedText(context, item.year, 30, 54, 2)
  context.fillStyle = MUTED
  x = trackedText(context, item.label, x + 36, 54, 4)
  if (item.extra) trackedText(context, `·   ${item.extra}`, x + 30, 54, 4)
  return 128
}

/** The year, tag and title under a card, drawn on a transparent canvas. */
function captionTexture(item: RoomItem) {
  const { canvas, context } = canvasOf(CAP_W, CAP_H)
  if (context) {
    context.translate(6, 0)
    context.textBaseline = 'alphabetic'
    const prospective = item.kind === 'prospective'
    const titleY = prospective ? prospectiveHeader(context, item) : historicalHeader(context, item)

    let size = prospective ? 46 : 50
    context.font = `500 ${size}px ${MONO}`
    while (context.measureText(item.title).width > CAP_W - 20 && size > 24) {
      size -= 2
      context.font = `500 ${size}px ${MONO}`
    }
    context.fillStyle = INK
    context.fillText(item.title, 0, titleY)

    if (item.tags) {
      context.font = `500 22px ${MONO}`
      context.fillStyle = MUTED
      trackedText(context, item.tags.join('   ·   '), 0, 268, 3)
    }
  }
  return colorTexture(canvas)
}

const CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const

/** Corner brackets (prospective) or plus marks (historical) around a card. */
function cornerMarks(width: number, height: number, prospective: boolean) {
  const offset = prospective ? 0.3 : 0.14
  const halfWidth = width / 2 + offset
  const halfHeight = height / 2 + offset
  const points = CORNERS.flatMap(([sx, sy]) => {
    const x = sx * halfWidth
    const y = sy * halfHeight
    return prospective
      ? [x, y, 0, x - sx * 0.5, y, 0, x, y, 0, x, y - sy * 0.5, 0]
      : [x - 0.09, y, 0, x + 0.09, y, 0, x, y - 0.09, 0, x, y + 0.09, 0]
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  const material = prospective
    ? new LineBasicMaterial({ color: new Color(TEAL), toneMapped: false, fog: false })
    : new LineBasicMaterial({ color: 0x9aa0a6, transparent: true, opacity: 0.55, toneMapped: false, fog: false })
  return new LineSegments(geometry, material)
}

/**
 * Wraps flat geometry onto a sphere of radius `distance` centred on the scene
 * origin (local +z points at it), so card corners stay as far as the middle.
 */
function bendToSphere<T extends BufferGeometry>(geometry: T, distance: number) {
  const position = geometry.getAttribute('position')
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index)
    const y = position.getY(index)
    position.setZ(index, position.getZ(index) + distance - Math.sqrt(Math.max(distance * distance - x * x - y * y, 1)))
  }
  position.needsUpdate = true
  return geometry
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function ring() {
  const mark = element('i', 'ring')
  mark.setAttribute('aria-hidden', 'true')
  return mark
}

/** The info panel of one card, built from text nodes only. */
function infoPanel(item: RoomItem, index: number, onSelect?: (id: string) => void) {
  const prospective = item.kind === 'prospective'
  const panel = element('section', `info ${prospective ? 'pros' : 'hist'}`)
  const titleId = `museum-room-card-${index}`
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-labelledby', titleId)

  const close = element('button', 'close', '✕')
  close.type = 'button'
  close.setAttribute('aria-label', 'Fermer la fiche')

  const tagline = element('div', 'tagline')
  tagline.append(ring(), element('span', '', item.popupTag), element('span', 'sep', '·'), element('span', '', item.year))

  const title = element('h2', 'title', item.title)
  title.id = titleId

  const cta = element('button', 'btn')
  cta.type = 'button'
  cta.append(ring(), `${item.cta} ↗`)
  const status = element('span', 'status')
  status.append(ring(), item.status)
  const foot = element('div', 'foot')
  if (onSelect) {
    cta.addEventListener('click', () => {
      cta.focus({ preventScroll: true })
      onSelect(item.id)
    })
    foot.append(cta)
  }
  foot.append(status)

  panel.append(
    close,
    tagline,
    element('div', 'meta', `Pays : ${item.countries} | Domaine : ${item.domain}`),
    title,
    element('div', 'rule'),
    element('div', 'label', prospective ? 'Résumé du scénario' : 'Résumé'),
    element('p', 'summary', item.summary),
    element('div', 'label', prospective ? 'Impact humain projeté' : 'Impact documenté'),
    element('p', 'impact', item.impact),
    foot,
  )
  return { panel, close }
}

function isControl(target: EventTarget | null) {
  return target instanceof Element && target.closest('button, a, input, select, textarea') !== null
}

/** Resolves once the card fonts are ready, or straight away where fonts cannot be awaited. */
function fontsLoaded() {
  if (!('fonts' in document)) return Promise.resolve()
  return Promise.all([
    document.fonts.load('500 20px "JetBrains Mono"'),
    document.fonts.load('500 20px "Barlow Condensed"'),
  ]).then(() => undefined, () => undefined)
}

export interface MountedSphereRoom {
  /** Switches between the guided route and a free orbit around the room. */
  setFreeView(free: boolean): void
  dispose(): void
}

/**
 * Mounts the sphere room: the cards hang on the inside of a sphere and the
 * camera, at its centre, walks from one to the next. Arrow keys and the wheel
 * walk the route, Enter or a click opens the card's panel, Escape closes it.
 */
export function mountSphereRoom(
  host: HTMLDivElement,
  { interactive, items, onSelect }: { interactive: boolean; items: readonly RoomItem[]; onSelect?: (id: string) => void },
): MountedSphereRoom | undefined {
  if (items.length === 0) return
  let setFreeView: MountedSphereRoom['setFreeView'] = () => {}
  const mounted = mountCursorScene(host, interactive, (requestDraw) => {
    const room = createRoom(host, items, requestDraw, onSelect)
    setFreeView = room.setFreeView
    return room
  })
  if (!mounted) return
  return { setFreeView: (free) => setFreeView(free), dispose: mounted.dispose }
}

function createRoom(host: HTMLDivElement, items: readonly RoomItem[], requestDraw: () => void, onSelect?: (id: string) => void) {
  const scene = new Scene()
  scene.fog = new FogExp2(0x050508, 0.035 * 12 / RADIUS)
  // A fixed eye at the centre; the route or the orbit controls aim it before each frame.
  const view = {
    height: 0, distance: 0, targetHeight: 0, desktopFov: 60, mobileFov: 72, far: 200, toneMapping: ACESFilmicToneMapping,
    look: { pitch: 0, yawRange: 0, pitchRange: 0 },
  }
  const textures: Texture[] = []
  const lineMaterials: LineMaterial[] = []
  const overlay = host.parentElement ?? host
  const input = host.closest('main') ?? overlay

  buildShell(scene)
  const smoke = buildSmoke(scene)
  const route = scatterOnSphere(items.length)
  const glow = nodeTexture()
  textures.push(glow)
  route.forEach((point, index) => {
    buildConnection(scene, point, route[(index + 1) % route.length], index, glow, lineMaterials)
  })

  // ---------- Route and free view ----------
  let current = 0
  let target = 0
  let progress = 1
  let transitioning = false
  let wantFree = false
  let free = false
  let controls: OrbitControls | null = null
  const eye = new Vector3()
  let previousSeconds = 0

  const status = element('p', 'museum-room__sr')
  status.setAttribute('role', 'status')
  overlay.append(status)

  function announce(index: number) {
    status.textContent = `Carte ${index + 1} sur ${items.length} : ${items[index].title}. Entrée pour ouvrir la fiche.`
  }

  function step(delta: number) {
    if (free) return false
    if (transitioning) return true
    const next = (current + delta + items.length) % items.length
    closePanel()
    announce(next)
    target = next
    if (stillMotion()) current = next
    else {
      transitioning = true
      progress = 0
    }
    requestDraw()
    return true
  }

  function aimRoute(camera: PerspectiveCamera) {
    camera.position.set(0, 0, 0)
    if (!transitioning) {
      camera.lookAt(route[current])
      return
    }
    const from = route[current].clone().normalize()
    const to = route[target].clone().normalize()
    camera.lookAt(from.lerp(to, easeInOutCubic(progress)).normalize().multiplyScalar(IMAGE_DIST))
  }

  function orbitControls(camera: PerspectiveCamera) {
    const orbit = new OrbitControls(camera, host)
    orbit.enablePan = false
    orbit.minDistance = 0.01
    orbit.maxDistance = RADIUS * 2
    orbit.dampingFactor = 0.05
    // The scene resets the camera every frame, so keep the eye the controls move it to.
    orbit.addEventListener('change', () => {
      eye.copy(camera.position)
      requestDraw()
    })
    return orbit
  }

  function applyView(camera: PerspectiveCamera) {
    if (wantFree === free) return
    free = wantFree
    if (free) {
      // The shared renderer resets the camera before this hook. Restore the route first.
      aimRoute(camera)
      const direction = camera.getWorldDirection(new Vector3())
      controls ??= orbitControls(camera)
      eye.copy(direction).multiplyScalar(-0.1)
      controls.target.set(0, 0, 0)
      // Damping needs a running loop, which reduced motion stops.
      controls.enableDamping = !stillMotion()
      transitioning = false
      current = target
    }
    if (controls) controls.enabled = free
  }

  // ---------- Cards ----------
  const cards: Mesh[] = []
  const cardWidths: number[] = []
  const raycaster = new Raycaster()
  let disposed = false
  let fontTimer: ReturnType<typeof setTimeout> | undefined

  function buildCard(item: RoomItem, index: number, source: CardSource) {
    const prospective = item.kind === 'prospective'
    const { texture, aspect } = plateTexture(source, prospective)
    const caption = captionTexture(item)
    textures.push(texture, caption)
    const width = CARD_HEIGHT * aspect

    const group = new Group()
    group.position.copy(route[index])
    group.lookAt(0, 0, 0)
    const scale = S * (prospective ? 1.25 : 1)
    group.scale.setScalar(scale)
    const bend = <T extends BufferGeometry>(geometry: T) => bendToSphere(geometry, IMAGE_DIST / scale)

    // A slight hand-placed tilt makes the cards feel like physical plates.
    const body = new Group()
    body.rotation.set((seeded(index, 6) - 0.5) * 0.06, (seeded(index, 5) - 0.5) * 0.14, (seeded(index, 7) - 0.5) * 0.05)
    group.add(body)

    const frame = new Mesh(
      bend(new PlaneGeometry(width + 0.12, CARD_HEIGHT + 0.12, 16, 16)),
      new MeshBasicMaterial({ color: 0x08080a, side: DoubleSide }),
    )
    frame.position.z = -0.03
    body.add(frame)

    const card = new Mesh(bend(new PlaneGeometry(width, CARD_HEIGHT, 16, 16)), new MeshBasicMaterial({ map: texture, side: DoubleSide }))
    card.userData = { index }
    body.add(card)

    const captionWidth = 6
    const captionHeight = captionWidth * (CAP_H / CAP_W)
    const captionGeometry = new PlaneGeometry(captionWidth, captionHeight, 24, 8)
    captionGeometry.translate(-width / 2 + captionWidth / 2 - 0.03, -CARD_HEIGHT / 2 - 0.14 - captionHeight / 2, 0)
    const label = new Mesh(bend(captionGeometry), new MeshBasicMaterial({
      map: caption, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false,
    }))
    label.position.z = 0.02
    label.renderOrder = 2
    body.add(label)

    const marks = cornerMarks(width, CARD_HEIGHT, prospective)
    bend(marks.geometry)
    marks.position.z = 0.02
    body.add(marks)

    scene.add(group)
    cards[index] = card
    cardWidths[index] = width
  }

  const fontsReady = Promise.race([
    fontsLoaded(),
    new Promise<void>((resolve) => { fontTimer = setTimeout(resolve, FONT_WAIT_MS) }),
  ])
  void Promise.all([fontsReady, ...items.map(({ image }, index) => loadImage(image, index))]).then(([, ...sources]) => {
    clearTimeout(fontTimer)
    if (disposed) return
    sources.forEach((source, index) => buildCard(items[index], index, source))
    requestDraw()
  })

  // ---------- Info panel ----------
  let panel: { element: HTMLElement; index: number; returnFocus: Element | null } | null = null

  function openPanel(index: number, fromKeyboard: boolean) {
    const returnFocus = document.activeElement
    closePanel()
    const item = items[index]
    const { panel: element, close } = infoPanel(item, index, onSelect)
    close.addEventListener('click', closePanel)
    overlay.append(element)
    panel = { element, index, returnFocus }
    if (fromKeyboard) close.focus()
    requestDraw()
  }

  function closePanel() {
    if (!panel) return
    const { element, returnFocus } = panel
    const hadFocus = element.contains(document.activeElement)
    element.remove()
    panel = null
    if (hadFocus && returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus()
  }

  function togglePanel(index: number, fromKeyboard: boolean) {
    if (panel?.index === index) closePanel()
    else openPanel(index, fromKeyboard)
  }

  const corner = new Vector3()
  const forward = new Vector3()

  function projectSide(index: number, side: number, camera: PerspectiveCamera) {
    corner.set(side * cardWidths[index] / 2, 0, 0)
    cards[index].localToWorld(corner)
    camera.getWorldDirection(forward)
    const behind = corner.clone().sub(camera.position).dot(forward) <= 0
    corner.project(camera)
    return {
      x: (corner.x * 0.5 + 0.5) * host.clientWidth,
      y: (-corner.y * 0.5 + 0.5) * host.clientHeight,
      behind,
    }
  }

  /** Keeps the panel beside its card: on its right, else on its left, always on screen. */
  function placePanel(camera: PerspectiveCamera) {
    if (!panel || !cards[panel.index]) return
    const { element, index } = panel
    const a = projectSide(index, 1, camera)
    const b = projectSide(index, -1, camera)
    if (a.behind || b.behind) {
      element.style.visibility = 'hidden'
      return
    }
    element.style.visibility = 'visible'

    const { clientWidth: width, clientHeight: height } = host
    const panelWidth = element.offsetWidth
    const panelHeight = element.offsetHeight
    const gap = 28
    const margin = 16
    let x = Math.max(a.x, b.x) + gap
    if (x + panelWidth > width - margin) {
      const left = Math.min(a.x, b.x) - gap - panelWidth
      x = left >= margin ? left : Math.max(margin, width - margin - panelWidth)
    }
    const y = Math.min(Math.max((a.y + b.y) / 2 - panelHeight / 2, margin), Math.max(margin, height - panelHeight - margin))
    element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  // ---------- Input, scoped to the room ----------
  let wheelTotal = 0
  let wheelTimer: ReturnType<typeof setTimeout> | undefined
  let lastWheelStep = -Infinity

  const onWheel = (event: WheelEvent) => {
    if (free) return
    event.preventDefault()
    if (transitioning) {
      wheelTotal = 0
      return
    }
    const now = performance.now()
    if (now - lastWheelStep < WHEEL_COOLDOWN_MS) return
    // A change of direction starts over, so opposite gestures do not fight.
    if (wheelTotal !== 0 && Math.sign(event.deltaY) !== Math.sign(wheelTotal)) wheelTotal = 0
    wheelTotal += event.deltaY
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => { wheelTotal = 0 }, WHEEL_RESET_MS)
    if (Math.abs(wheelTotal) < WHEEL_THRESHOLD) return
    step(Math.sign(wheelTotal))
    wheelTotal = 0
    lastWheelStep = now
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      closePanel()
      return
    }
    const delta = STEP_KEYS[event.key]
    if (delta !== undefined && step(delta)) {
      event.preventDefault()
      return
    }
    if (event.key === 'Enter' && !isControl(event.target)) {
      event.preventDefault()
      togglePanel(current, true)
    }
  }

  const onContextMenu = (event: MouseEvent) => event.preventDefault()

  host.addEventListener('wheel', onWheel, { passive: false })
  host.addEventListener('contextmenu', onContextMenu)
  input.addEventListener('keydown', onKeyDown)
  announce(0)

  return {
    scene,
    view,
    setFreeView(next: boolean) {
      wantFree = next
      if (next) closePanel()
      requestDraw()
    },
    animate(seconds: number) {
      const delta = previousSeconds ? Math.min(seconds - previousSeconds, 0.05) : 1 / 60
      previousSeconds = seconds
      if (transitioning) {
        progress = Math.min(1, progress + delta * TRANSITION_SPEED)
        if (progress === 1) {
          transitioning = false
          current = target
        }
      }
      smoke.update(seconds, delta)
    },
    beforeRender(camera: PerspectiveCamera) {
      applyView(camera)
      if (free && controls) {
        camera.position.copy(eye)
        controls.update()
      } else {
        aimRoute(camera)
      }
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      placePanel(camera)
    },
    onClick(ndc: Vector2, camera: PerspectiveCamera) {
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      raycaster.setFromCamera(ndc, camera)
      const [hit] = raycaster.intersectObjects(cards, false)
      if (hit) togglePanel(hit.object.userData.index as number, false)
    },
    resize() {
      for (const material of lineMaterials) material.resolution.set(host.clientWidth, host.clientHeight)
    },
    dispose() {
      disposed = true
      clearTimeout(fontTimer)
      clearTimeout(wheelTimer)
      closePanel()
      status.remove()
      host.removeEventListener('wheel', onWheel)
      host.removeEventListener('contextmenu', onContextMenu)
      input.removeEventListener('keydown', onKeyDown)
      controls?.dispose()
      scene.traverse((object: Object3D) => {
        const { geometry, material } = object as Partial<Mesh<BufferGeometry, Material>>
        // Sprites share one geometry across the whole page; only their materials are ours.
        if (!(object instanceof Sprite)) geometry?.dispose()
        material?.dispose()
      })
      for (const texture of textures) texture.dispose()
    },
  }
}

/** The sphere wall, its latitude and meridian grid, and the lights. */
function buildShell(scene: Scene) {
  scene.add(new Mesh(new SphereGeometry(RADIUS, 64, 64), new MeshStandardMaterial({
    color: 0x111115, roughness: 0.9, metalness: 0.1, side: BackSide, transparent: true, opacity: 0.72,
  })))

  const grid = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false })
  for (let row = 0; row < 14; row++) {
    const y = -0.9 + (row / 13) * 1.8
    const radius = Math.sqrt(RADIUS * RADIUS - y * y)
    const points = Array.from({ length: 65 }, (_, s) => {
      const angle = (s / 64) * Math.PI * 2
      return new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
    })
    scene.add(new LineLoop(new BufferGeometry().setFromPoints(points), grid))
  }
  for (let meridian = 0; meridian < 18; meridian++) {
    const angle = (meridian / 18) * Math.PI * 2
    const points = Array.from({ length: 41 }, (_, s) => {
      const y = -RADIUS + (s / 40) * RADIUS * 2
      const radius = Math.sqrt(Math.max(0, RADIUS * RADIUS - y * y))
      return new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
    })
    scene.add(new Line(new BufferGeometry().setFromPoints(points), grid))
  }

  scene.add(new AmbientLight(0xffffff, 0.22))
  scene.add(new HemisphereLight(0xcfd8e3, 0x1a1a22, 0.35))
  scene.add(new PointLight(0xffffff, 55 * LIGHT_SCALE, RADIUS * 2))
  const upper = new PointLight(0xbfc7d5, 8 * LIGHT_SCALE, RADIUS * 1.6, 2)
  upper.position.set(0, RADIUS * 0.55, 0)
  const lower = new PointLight(0xbfc7d5, 6 * LIGHT_SCALE, RADIUS * 1.6, 2)
  lower.position.set(0, -RADIUS * 0.55, 0)
  scene.add(upper, lower)
}

/** Grey smoke drifting outside the sphere. */
function buildSmoke(scene: Scene) {
  const base = new Float32Array(SMOKE_COUNT * 3)
  const offsets = new Float32Array(SMOKE_COUNT)
  const speeds = new Float32Array(SMOKE_COUNT)
  const colors = new Float32Array(SMOKE_COUNT * 3)
  for (let index = 0; index < SMOKE_COUNT; index++) {
    const radius = RADIUS + 1.5 + Math.random() * 28
    const phi = Math.acos(-1 + (2 * index) / SMOKE_COUNT)
    const theta = Math.sqrt(SMOKE_COUNT * Math.PI) * phi
    base.set([
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta),
      radius * Math.cos(phi),
    ], index * 3)
    offsets[index] = Math.random() * Math.PI * 2
    speeds[index] = 0.001 + Math.random() * 0.003
    const shade = 0.35 + Math.random() * 0.45
    colors.set([shade, shade, shade], index * 3)
  }
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(base.slice(), 3)
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  const smoke = new Points(geometry, new PointsMaterial({
    size: 0.18 * (RADIUS / 12), vertexColors: true, transparent: true, opacity: 0.28,
    sizeAttenuation: true, depthWrite: false, blending: NormalBlending,
  }))
  scene.add(smoke)

  return {
    update(seconds: number, delta: number) {
      for (let index = 0; index < SMOKE_COUNT; index++) {
        const phase = seconds * speeds[index]
        position.setXYZ(
          index,
          base[index * 3] + Math.sin(phase + offsets[index]) * 0.6,
          base[index * 3 + 1] + Math.cos(phase * 0.7 + offsets[index]) * 0.6,
          base[index * 3 + 2] + Math.sin(phase * 0.5 + offsets[index]) * 0.6,
        )
      }
      position.needsUpdate = true
      smoke.rotation.y += 0.048 * delta
    },
  }
}

/** An S-shaped link hugging the wall from card `a` to card `b`: solid orange, then dashed teal, with dust. */
function buildConnection(scene: Scene, a: Vector3, b: Vector3, index: number, glow: Texture, lineMaterials: LineMaterial[]) {
  const from = a.clone().normalize()
  const to = b.clone().normalize()
  const chord = a.distanceTo(b)
  const lateral = new Vector3().crossVectors(from.clone().add(to).normalize(), to.clone().sub(from).normalize()).normalize()
  const sign = index % 2 === 0 ? 1 : -1

  const pointAt = (t: number) => {
    const direction = from.clone().lerp(to, t).normalize()
    const radius = IMAGE_DIST - 0.3 - Math.sin(Math.PI * t) * 0.4 * S
    const wobble = Math.sin(Math.PI * 2 * t) * chord * 0.09 * sign
    return direction.multiplyScalar(radius).add(lateral.clone().multiplyScalar(wobble))
  }

  // Start and end away from the cards.
  const trim = Math.min(0.32, (3.6 * S) / chord)
  const samples = 90
  const points = Array.from({ length: samples + 1 }, (_, k) => pointAt(trim + (1 - 2 * trim) * (k / samples)))
  const half = Math.floor(samples / 2)
  const background = new Color(0x0a0a0e)
  const orange = new Color(ORANGE)
  const teal = new Color(TEAL)

  const stroke = (slice: Vector3[], shade: (k: number, n: number) => Color, dashed: boolean) => {
    const geometry = new LineGeometry()
    geometry.setPositions(slice.flatMap(({ x, y, z }) => [x, y, z]))
    geometry.setColors(slice.flatMap((_, k) => shade(k, slice.length).toArray()))
    const material = new LineMaterial({
      linewidth: 2, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
      dashed, dashSize: 0.3 * S, gapSize: 0.22 * S, resolution: new Vector2(1, 1),
    })
    material.toneMapped = false
    lineMaterials.push(material)
    const line = new Line2(geometry, material)
    if (dashed) line.computeLineDistances()
    scene.add(line)
  }

  stroke(points.slice(0, half + 1), (k, n) => background.clone().lerp(orange, Math.min(1, k / (n * 0.25))), false)
  stroke(points.slice(half), (k, n) => background.clone().lerp(teal, Math.min(1, (n - 1 - k) / (n * 0.25))), true)

  const node = new Sprite(new SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, depthWrite: false, fog: false, toneMapped: false }))
  node.position.copy(points[half])
  node.scale.setScalar(0.5 * S)
  scene.add(node)

  const dust = new Float32Array(DUST_COUNT * 3)
  const colors = new Float32Array(DUST_COUNT * 3)
  const tint = new Color()
  const spread = 2.4 * S
  const jitter = () => (Math.random() + Math.random() + Math.random() - 1.5) * spread
  for (let k = 0; k < DUST_COUNT; k++) {
    const t = 0.06 + 0.88 * ((Math.random() + Math.random()) / 2)
    const point = pointAt(t)
    dust.set([point.x + jitter(), point.y + jitter(), point.z + jitter()], k * 3)
    const bright = 0.3 + Math.random() * 0.7
    if (Math.random() < 0.35) tint.setRGB(0.6, 0.62, 0.65)
    else tint.copy(orange).lerp(teal, t)
    colors.set([tint.r * bright, tint.g * bright, tint.b * bright], k * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(dust, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  scene.add(new Points(geometry, new PointsMaterial({
    size: 0.07 * S, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true, fog: false,
  })))
}
