import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three'
import { portalFragment, portalVertex } from './portalMaterial'

const halfWidth = 0.36
const openingHeight = 4.1
const wallDepth = 0.55
const cameraHeight = 1.58
const cameraDistance = 8.8
const surfaces = { background: 0, wall: 1, floor: 2, recess: 3, haze: 4, frame: 5, aperture: 6 } as const

function buildPortal(scene: Scene) {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const surfaceKinds: number[] = []
  type Point = [number, number, number]

  function quad(surface: keyof typeof surfaces, hex: number, a: Point, b: Point, c: Point, d: Point) {
    const start = positions.length / 3
    const color = new Color(hex)
    for (const point of [a, b, c, d]) {
      positions.push(...point)
      colors.push(color.r, color.g, color.b)
      surfaceKinds.push(surfaces[surface])
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }

  const left = -halfWidth
  const right = halfWidth
  const top = openingHeight
  const back = -wallDepth
  const wall = 0x10151c
  const recess = 0x20303b
  const frame = 0x243543
  const frameOuter = halfWidth + 0.17
  const frameTop = top + 0.17
  const frameFront = 0.018

  // Draw back to front where the translucent wall and haze overlap solid surfaces.
  quad('background', 0x0e1723, [-20, 0, -2], [20, 0, -2], [20, 10, -2], [-20, 10, -2])
  quad('aperture', 0xffffff, [left, 0, back], [right, 0, back], [right, top, back], [left, top, back])
  quad('recess', recess, [left, 0, 0], [left, 0, back], [left, top, back], [left, top, 0])
  quad('recess', recess, [right, 0, back], [right, 0, 0], [right, top, 0], [right, top, back])
  quad('recess', recess, [left, top, 0], [right, top, 0], [right, top, back], [left, top, back])
  quad('floor', 0x0a1119, [-20, 0, back], [20, 0, back], [20, 0, 25], [-20, 0, 25])
  quad('wall', wall, [-20, 0, 0], [left, 0, 0], [left, 10, 0], [-20, 10, 0])
  quad('wall', wall, [right, 0, 0], [20, 0, 0], [20, 10, 0], [right, 10, 0])
  quad('wall', wall, [left, top, 0], [right, top, 0], [right, 10, 0], [left, 10, 0])
  quad('frame', frame, [-frameOuter, 0, frameFront], [left, 0, frameFront], [left, frameTop, frameFront], [-frameOuter, frameTop, frameFront])
  quad('frame', frame, [right, 0, frameFront], [frameOuter, 0, frameFront], [frameOuter, frameTop, frameFront], [right, frameTop, frameFront])
  quad('frame', frame, [left, top, frameFront], [right, top, frameFront], [right, frameTop, frameFront], [left, frameTop, frameFront])
  quad('haze', 0xffffff, [-4, 0, 0.04], [4, 0, 0.04], [4, 7, 0.04], [-4, 7, 0.04])

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('surface', new Float32BufferAttribute(surfaceKinds, 1))
  geometry.setIndex(indices)
  const material = new ShaderMaterial({
    vertexShader: portalVertex,
    fragmentShader: portalFragment,
    uniforms: { opening: { value: new Vector2(halfWidth, openingHeight) } },
    vertexColors: true,
    side: DoubleSide,
    transparent: true,
    forceSinglePass: true,
  })
  scene.add(new Mesh(geometry, material))

  return () => {
    geometry.dispose()
    material.dispose()
  }
}

export function mountPortal(host: HTMLDivElement, interactive: boolean) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return

  const renderer = new WebGLRenderer({ canvas, context, antialias: true })
  const scene = new Scene()
  scene.background = new Color(0x080809)
  const disposePortal = buildPortal(scene)
  const camera = new PerspectiveCamera(40, 1, 0.1, 60)
  const target = new Vector2()
  const offset = new Vector2()
  const input = host.parentElement ?? host
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let frame: number | null = null
  let previousTime = 0
  let available = true

  function requestDraw() {
    if (frame === null && available) frame = requestAnimationFrame(draw)
  }

  function draw(time: number) {
    frame = null
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 1 / 60
    previousTime = time
    offset.x = MathUtils.damp(offset.x, target.x, 6.5, delta)
    offset.y = MathUtils.damp(offset.y, target.y, 6.5, delta)

    camera.position.set(offset.x, cameraHeight + offset.y, cameraDistance)
    camera.lookAt(offset.x * 0.24, 1.65 + offset.y * 0.24, 0)
    renderer.render(scene, camera)
    if (host.dataset.renderer !== 'webgl') host.dataset.renderer = 'webgl'

    if (offset.distanceToSquared(target) > 0.000001) requestDraw()
    else previousTime = 0
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return

    camera.aspect = width / height
    camera.fov = camera.aspect < 1 ? 46 : 40
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, interactive ? 1.25 : 1))
    renderer.setSize(width, height, false)
    requestDraw()
  }

  function followPointer(event: PointerEvent) {
    if (!interactive || reducedMotion.matches || event.pointerType === 'touch') return

    const bounds = host.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const x = MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1)
    const y = MathUtils.clamp(1 - (event.clientY - bounds.top) / bounds.height * 2, -1, 1)
    target.set(x * 0.31, y * 0.18)
    requestDraw()
  }

  function centerCamera() {
    target.set(0, 0)
    if (reducedMotion.matches) offset.set(0, 0)
    requestDraw()
  }

  function showFallback() {
    available = false
    if (frame !== null) cancelAnimationFrame(frame)
    frame = null
    previousTime = 0
    delete host.dataset.renderer
  }

  function resumeRendering() {
    available = true
    resize()
  }

  host.append(canvas)
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  input.addEventListener('pointermove', followPointer)
  input.addEventListener('pointerleave', centerCamera)
  canvas.addEventListener('webglcontextlost', showFallback)
  canvas.addEventListener('webglcontextrestored', resumeRendering)
  reducedMotion.addEventListener('change', centerCamera)
  resize()

  return () => {
    showFallback()
    observer.disconnect()
    input.removeEventListener('pointermove', followPointer)
    input.removeEventListener('pointerleave', centerCamera)
    canvas.removeEventListener('webglcontextlost', showFallback)
    canvas.removeEventListener('webglcontextrestored', resumeRendering)
    reducedMotion.removeEventListener('change', centerCamera)
    disposePortal()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
}
