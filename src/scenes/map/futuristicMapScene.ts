import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  QuadraticBezierCurve3,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import type { Material, Object3D, PerspectiveCamera, Texture, Vector2 } from 'three'
import { categories } from '../../app/contracts'
import type { FilterKind } from '../../app/contracts'
import type { NavigationGroup } from '../../navigation/groups'
import { mountCursorScene } from '../gate/cursorScene'
import countryPositions from './country-positions.json'

export interface MapExhibit {
  id: string
  title: string
  year: number
  countries: readonly string[]
  category: string
  prospective: boolean
}

export interface MapSceneOptions {
  kind: FilterKind
  /** The groups of the current view in display order; empty groups are drawn but cannot be picked. */
  groups: readonly NavigationGroup[]
  exhibits: readonly MapExhibit[]
  onPick(value: string): void
}

export interface MountedMap {
  select(value: string): void
  dispose(): void
}

const PRESENT = 2026
const RADIUS = 1.7
const YEAR_SPACING = 0.21
const ORANGE = 0xff5a2c
const TEAL = 0x6fb7d6
const PAPER = 0xe9e4dc
const WHEEL_PAUSE_MS = 260
const DRAG_THRESHOLD = 5
const DRAG_SPEED = 0.006
const MAX_TILT = 1.2
const EASE = 0.08
const positions: Partial<Record<string, number[]>> = countryPositions

/** How close (in screen pixels) a click must land to pick a node. */
const PICK_RADIUS: Record<FilterKind, number> = { pays: 30, annee: 28, categorie: 60 }

/** Camera distance and content offset that keep each view framed beside the panel. */
const FRAMING: Record<FilterKind, (aspect: number, wide: boolean) => { distance: number; x: number; y: number }> = {
  pays: (aspect, wide) => ({ distance: Math.max(6.5, 2.7 / (0.364 * aspect)), x: wide ? -0.9 : 0, y: wide ? 0 : 0.8 }),
  annee: (aspect, wide) => ({ distance: Math.max(6.5, 4.7 / (0.364 * aspect)), x: 0, y: wide ? -0.55 : 0.4 }),
  categorie: (aspect, wide) => ({ distance: Math.max(9.8, (wide ? 6.4 : 5.2) / (0.364 * aspect)), x: wide ? -0.9 : 0, y: wide ? 0 : 0.9 }),
}

/** Links drawn between the theme constellations, by index in `categories`. */
const THEME_LINKS = [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 1], [0, 3], [0, 7]] as const

type Random = () => number

function seeded(seed: number): Random {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

/** A standard normal sample (Box–Muller). */
function gaussian(random: Random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
}

function gaussianVector(random: Random, scale = 1) {
  return new Vector3(gaussian(random), gaussian(random), gaussian(random)).multiplyScalar(scale)
}

/** Latitude and longitude, in radians, read back from a country's equirectangular map position. */
export function countryAngles(code: string) {
  const position = positions[code]
  if (!position) return null
  const [x, y] = position
  return { lat: (90 - y * 1.8) * Math.PI / 180, lon: (x * 3.6 - 180) * Math.PI / 180 }
}

function onGlobe({ lat, lon }: { lat: number; lon: number }) {
  return new Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).multiplyScalar(RADIUS)
}

function spriteTexture(paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#fff'
    context.strokeStyle = '#fff'
    paint(context)
  }
  return new CanvasTexture(canvas)
}

function disc(context: CanvasRenderingContext2D, radius: number) {
  context.beginPath()
  context.arc(32, 32, radius, 0, 2 * Math.PI)
  context.fill()
}

function ring(context: CanvasRenderingContext2D, radius: number, width: number) {
  context.lineWidth = width
  context.beginPath()
  context.arc(32, 32, radius, 0, 2 * Math.PI)
  context.stroke()
}

const pad = (value: number) => String(value).padStart(2, '0')
const allProspective = (group: NavigationGroup) => group.total > 0 && group.prospective === group.total
const stillMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface Label {
  element: HTMLDivElement
  at: Vector3
  dx: number
  dy: number
  shown(): boolean
}

/**
 * Mounts the futuristic archive map: a dotted globe (countries), a wave of
 * years around the present (time) or theme constellations (domains). Every
 * node comes from the catalogue groups, so picking one names a real room.
 */
export function mountFuturisticMap(host: HTMLDivElement, options: MapSceneOptions): MountedMap | undefined {
  let select: MountedMap['select'] = () => {}
  const mounted = mountCursorScene(host, true, (requestDraw) => {
    const map = createMap(host, options, requestDraw)
    select = map.select
    return map
  })
  if (!mounted) return
  return { select: (value) => select(value), dispose: mounted.dispose }
}

function createMap(host: HTMLDivElement, { kind, groups, exhibits, onPick }: MapSceneOptions, requestDraw: () => void) {
  const random = seeded(11)
  const dot = spriteTexture((context) => disc(context, 28))
  const hollow = spriteTexture((context) => ring(context, 23, 7))
  const glow = spriteTexture((context) => {
    disc(context, 9)
    ring(context, 27, 3)
  })
  const textures: Texture[] = [dot, hollow, glow]

  const scene = new Scene()
  const content = new Group()
  scene.add(content)
  const view = { height: 0, distance: 7, targetHeight: 0, desktopFov: 40, mobileFov: 40, far: 100 }

  const layer = document.createElement('div')
  layer.className = 'fmap__labels'
  host.append(layer)
  const labels: Label[] = []
  const nodes: { value: string; at: Vector3 }[] = []
  const pickable = new Set(groups.filter(({ total }) => total > 0).map(({ value }) => value))
  let current: string | null = null

  function sprite(texture: Texture, color: number, size: number, at: Vector3) {
    const mark = new Sprite(new SpriteMaterial({ map: texture, color, transparent: true, depthWrite: false }))
    mark.scale.set(size, size, 1)
    mark.position.copy(at)
    content.add(mark)
    return mark
  }

  function marker(prospective: boolean, size: number, at: Vector3) {
    return prospective ? sprite(hollow, TEAL, size * 1.25, at) : sprite(dot, PAPER, size, at)
  }

  function points(coordinates: number[], color: number, size: number, opacity: number) {
    const tint = new Color(color)
    const colors = new Float32Array(coordinates.length)
    for (let index = 0; index < coordinates.length; index += 3) {
      const brightness = 0.3 + random() * 0.7
      colors.set([tint.r * brightness, tint.g * brightness, tint.b * brightness], index)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(coordinates), 3))
    geometry.setAttribute('color', new BufferAttribute(colors, 3))
    const cloud = new Points<BufferGeometry, PointsMaterial>(geometry, new PointsMaterial({
      size,
      map: dot,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: AdditiveBlending,
      alphaTest: 0.01,
    }))
    content.add(cloud)
    return cloud
  }

  function line(path: Vector3[], color: number, opacity: number, dashed = false) {
    const geometry = new BufferGeometry().setFromPoints(path)
    const material = dashed
      ? new LineDashedMaterial({ color, dashSize: 0.07, gapSize: 0.06, transparent: true, opacity })
      : new LineBasicMaterial({ color, transparent: true, opacity })
    const stroke = new Line(geometry, material)
    if (dashed) stroke.computeLineDistances()
    content.add(stroke)
    return stroke
  }

  function label(text: string, className: string, at: Vector3, [dx, dy] = [10, -6], shown = () => true) {
    const element = document.createElement('div')
    element.className = `fmap__lb ${className}`.trim()
    element.textContent = text
    layer.append(element)
    labels.push({ element, at, dx, dy, shown })
  }

  function node(value: string, at: Vector3) {
    if (pickable.has(value)) nodes.push({ value, at })
  }

  // --- Countries: a dotted globe that turns toward the selected country.
  let tiltX = 0
  let turnY = 0
  let spin = 0
  let aim: { x: number; y: number } | null = null
  const globeMarks: Sprite[] = []

  function buildWorld() {
    content.add(new Mesh(
      new SphereGeometry(RADIUS, 28, 18),
      new MeshBasicMaterial({ color: 0x6a5a4a, wireframe: true, transparent: true, opacity: 0.07 }),
    ))
    const placed = groups.flatMap((group) => {
      const angles = countryAngles(group.value)
      return angles && group.total > 0 ? [{ group, at: onGlobe(angles) }] : []
    })

    const cloud: number[] = []
    for (let index = 0; index < 2400; index++) {
      cloud.push(...gaussianVector(random).normalize().multiplyScalar(RADIUS * (0.25 + 0.75 * Math.cbrt(random()))).toArray())
    }
    for (const { at } of placed) {
      for (let index = 0; index < 70; index++) {
        cloud.push(...at.clone().add(gaussianVector(random, 0.2)).normalize().multiplyScalar(RADIUS * (0.9 + random() * 0.1)).toArray())
      }
    }
    points(cloud, PAPER, 0.028, 0.9)

    for (const [width, height, roll, pitch] of [[3, 1.15, 0.35, 1], [2.5, 2.1, -0.3, 0.4]]) {
      const orbit: Vector3[] = []
      for (let step = 0; step <= 120; step++) {
        const angle = step / 120 * 2 * Math.PI
        orbit.push(new Vector3(width * Math.cos(angle), height * Math.sin(angle), 0))
      }
      line(orbit, TEAL, 0.35, true).rotation.set(pitch, 0, roll)
    }

    placed.forEach(({ group, at }, index) => {
      const prospective = allProspective(group)
      globeMarks.push(marker(prospective, 0.11, at))
      label(group.label, prospective ? 'pro' : '', at)
      node(group.value, at)
      const next = placed[index + 1]
      if (!next) return
      const from = at.clone().normalize()
      const to = next.at.clone().normalize()
      const arc: Vector3[] = []
      for (let step = 0; step <= 40; step++) {
        const t = step / 40
        arc.push(from.clone().lerp(to, t).normalize().multiplyScalar(RADIUS * (1 + 0.16 * Math.sin(Math.PI * t))))
      }
      const future = allProspective(next.group)
      line(arc, future ? TEAL : ORANGE, future ? 0.45 : 0.5, future)
    })

    host.style.cursor = 'grab'
    return (value: string) => {
      const angles = countryAngles(value)
      if (!angles) return
      aim = { x: angles.lat * 0.75, y: -angles.lon }
      if (!stillMotion()) return
      tiltX = aim.x
      turnY = aim.y
    }
  }

  // --- Years: a wave of particles, solid before the present and dashed after it.
  function buildTime() {
    const xOf = (year: number) => (year - PRESENT) * YEAR_SPACING
    const yOf = (x: number) => 0.35 * Math.sin(x * 0.85 + 1) - 0.05
    const past: number[] = []
    const future: number[] = []
    for (let index = 0; index < 3600; index++) {
      const x = (random() * 2 - 1) * 4.9
      const target = x < 0 ? past : future
      target.push(x, yOf(x) + gaussian(random) * 0.26 * (1 - Math.abs(x) / 9), gaussian(random) * 0.8)
    }
    points(past, 0xff8a5c, 0.03, 0.85)
    points(future, TEAL, 0.03, 0.8)

    const years = groups.map(({ value }) => Number(value))
    const first = Math.min(...years, PRESENT)
    const last = Math.max(...years, PRESENT)
    const history: Vector3[] = []
    const prospect: Vector3[] = [new Vector3(0, yOf(0), 0)]
    for (let x = xOf(first); x <= xOf(last) + 0.001; x += 0.05) (x <= 0 ? history : prospect).push(new Vector3(x, yOf(x), 0))
    line(history, ORANGE, 0.9)
    line(prospect, TEAL, 0.7, true)
    line([new Vector3(0, -2.6, 0), new Vector3(0, 3.4, 0)], PAPER, 0.35)
    sprite(dot, 0xffffff, 0.09, new Vector3(0, yOf(0), 0))
    label('2026 · présent', 'dim', new Vector3(0, 3.4, 0), [-34, -18])

    for (const group of groups) {
      const year = Number(group.value)
      const at = new Vector3(xOf(year), yOf(xOf(year)), 0)
      const prospective = year > PRESENT
      marker(prospective, 0.14, at)
      label(group.value, prospective ? 'pro' : 'dim', at, [-10, 12])
      node(group.value, at)
    }
  }

  // --- Themes: one constellation per category, its exhibits linked to its centre.
  function buildDomains() {
    const centres: Vector3[] = []
    const clouds: Points<BufferGeometry, PointsMaterial>[] = []
    const spokes: { line: Line; category: string }[] = []
    const links: { line: Line; from: string; to: string }[] = []
    const names = new Map(groups.map(({ value, label }) => [value, label]))

    categories.forEach((category, index) => {
      const angle = (index - 1) / 7 * 2 * Math.PI + 0.35
      const centre = index ? new Vector3(Math.cos(angle) * 4.3, Math.sin(angle) * 2.5, gaussian(random) * 0.7) : new Vector3(-0.2, 0, 0)
      centres.push(centre)
      const spread = index ? 0.36 : 0.58
      const cloud: number[] = []
      for (let step = 0; step < (index ? 1000 : 1900); step++) {
        const scale = step % 3 ? spread * 0.55 : spread
        cloud.push(centre.x + gaussian(random) * scale, centre.y + gaussian(random) * scale * 0.9, centre.z + gaussian(random) * scale * 0.8)
      }
      clouds.push(points(cloud, index ? 0xcfc7ba : 0xffb89a, 0.036, 0.55))
      const nameAt = centre.clone().add(index ? new Vector3(-0.7, 0.9, 0) : new Vector3(-0.3, 0.1, 0))
      label(`${pad(index + 1)} · ${names.get(category) ?? category}`, 'dim', nameAt, [0, 0])
      node(category, centre)

      for (const exhibit of exhibits.filter((item) => item.category === category)) {
        const at = centre.clone().add(new Vector3(gaussian(random) * spread * 0.9, gaussian(random) * spread * 0.7, gaussian(random) * 0.3))
        marker(exhibit.prospective, 0.12, at)
        spokes.push({ line: line([centre, at], exhibit.prospective ? TEAL : ORANGE, 0.7, exhibit.prospective), category })
        label(`${exhibit.year} · ${exhibit.title}`, exhibit.prospective ? 'pro' : '', at, [8, -4], () => current === category)
      }
    })

    for (const [from, to] of THEME_LINKS) {
      const start = centres[from]
      const end = centres[to]
      const middle = start.clone().add(end).multiplyScalar(0.5)
      const bend = from && to
        ? middle.clone().setZ(0).normalize().multiplyScalar(0.55)
        : new Vector3(start.y - end.y, end.x - start.x, 0).normalize().multiplyScalar(0.7)
      const path = new QuadraticBezierCurve3(start, middle.clone().add(bend), end).getPoints(48).slice(6, -6)
      links.push({ line: line(path, TEAL, 0.22, true), from: categories[from], to: categories[to] })
    }

    return (value: string) => {
      clouds.forEach((cloud, index) => { cloud.material.opacity = categories[index] === value ? 1 : 0.6 })
      for (const spoke of spokes) spoke.line.visible = spoke.category === value
      for (const link of links) {
        const lit = link.from === value || link.to === value
        const material = link.line.material as LineDashedMaterial
        material.opacity = lit ? 0.85 : 0.22
        material.color.set(lit ? ORANGE : TEAL)
      }
    }
  }

  let onSelect: (value: string) => void = () => {}
  if (kind === 'pays') onSelect = buildWorld()
  else if (kind === 'annee') buildTime()
  else onSelect = buildDomains()

  const halo = sprite(glow, ORANGE, 0.5, new Vector3())
  halo.visible = false

  function select(value: string) {
    const picked = nodes.find((item) => item.value === value)
    if (!picked) return
    current = value
    halo.position.copy(picked.at)
    halo.visible = true
    onSelect(value)
    requestDraw()
  }

  const world = new Vector3()
  const toCamera = new Vector3()

  /** How much a point on the globe faces the camera: below zero it is on the far side. */
  function facing(point: Vector3, camera: PerspectiveCamera) {
    if (kind !== 'pays') return 1
    const normal = point.clone().sub(content.position).normalize()
    return normal.dot(toCamera.copy(camera.position).sub(point).normalize())
  }

  /** Screen position of a point of the content, in host pixels. */
  function project(at: Vector3, camera: PerspectiveCamera) {
    content.localToWorld(world.copy(at))
    const point = world.clone()
    world.project(camera)
    return { x: (world.x + 1) / 2 * host.clientWidth, y: (1 - world.y) / 2 * host.clientHeight, point }
  }

  // Dragging turns the globe; the click that ends a drag picks nothing.
  let drag: { x: number; y: number; startX: number; startY: number; moved: boolean } | null = null
  let dragged = false

  const onPointerDown = (event: PointerEvent) => {
    dragged = false
    if (kind === 'pays') drag = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!drag) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.x = event.clientX
    drag.y = event.clientY
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_THRESHOLD) drag.moved = true
    if (!drag.moved) return
    aim = null
    turnY += dx * DRAG_SPEED
    tiltX = Math.max(-MAX_TILT, Math.min(MAX_TILT, tiltX + dy * DRAG_SPEED))
    spin = dx * DRAG_SPEED
    requestDraw()
  }
  const onPointerUp = () => {
    dragged = drag?.moved ?? false
    drag = null
  }

  // Scrolling over the years steps to the previous or next one.
  let lastWheel = -Infinity
  const onWheel = (event: WheelEvent) => {
    if (kind !== 'annee' || nodes.length === 0 || performance.now() - lastWheel < WHEEL_PAUSE_MS) return
    lastWheel = performance.now()
    const index = nodes.findIndex(({ value }) => value === current)
    const next = (index + (event.deltaY > 0 ? 1 : -1) + nodes.length) % nodes.length
    onPick(nodes[next].value)
  }

  host.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  host.addEventListener('wheel', onWheel, { passive: true })

  return {
    scene,
    view,
    select,
    animate() {
      if (kind !== 'pays' || drag) return
      if (aim) {
        turnY += Math.atan2(Math.sin(aim.y - turnY), Math.cos(aim.y - turnY)) * EASE
        tiltX += (aim.x - tiltX) * EASE
      } else {
        turnY += spin
        spin *= 0.95
      }
    },
    beforeRender(camera: PerspectiveCamera) {
      content.rotation.set(tiltX, turnY, 0)
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      for (const item of labels) {
        if (!item.shown()) {
          item.element.style.opacity = '0'
          continue
        }
        const { x, y, point } = project(item.at, camera)
        item.element.style.transform = `translate(${x + item.dx}px,${y + item.dy}px)`
        item.element.style.opacity = facing(point, camera) > -0.05 ? '1' : '0.1'
      }
      for (const mark of globeMarks) {
        content.localToWorld(world.copy(mark.position))
        mark.material.opacity = facing(world.clone(), camera) > 0 ? 1 : 0.25
      }
    },
    onClick(ndc: Vector2, camera: PerspectiveCamera) {
      if (dragged) {
        dragged = false
        return
      }
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      const pointer = { x: (ndc.x + 1) / 2 * host.clientWidth, y: (1 - ndc.y) / 2 * host.clientHeight }
      let best: string | null = null
      let closest = 1
      for (const { value, at } of nodes) {
        const { x, y, point } = project(at, camera)
        if (facing(point, camera) < -0.05) continue
        const distance = Math.hypot(x - pointer.x, y - pointer.y) / PICK_RADIUS[kind]
        if (distance < closest) {
          closest = distance
          best = value
        }
      }
      if (best !== null) onPick(best)
    },
    resize(camera: PerspectiveCamera) {
      const { distance, x, y } = FRAMING[kind](camera.aspect, camera.aspect > 1.15)
      view.distance = distance
      content.position.set(x, y, 0)
    },
    dispose() {
      host.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      host.removeEventListener('wheel', onWheel)
      host.style.cursor = ''
      layer.remove()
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
