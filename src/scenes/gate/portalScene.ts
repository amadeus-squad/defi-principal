import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three'
import type { BufferGeometry } from 'three'
import {
  concreteFragment,
  floorFragment,
  haloFragment,
  lightVertex,
  sourceFragment,
  surfaceVertex,
} from './portalShaders'

const halfWidth = 0.36
const openingHeight = 3.3
const wallDepth = 1.18
const cameraHeight = 1.58
const cameraDistance = 8.8

function buildPortal(scene: Scene) {
  const opening = { value: new Vector2(halfWidth, openingHeight) }
  const concrete = new ShaderMaterial({
    vertexShader: surfaceVertex,
    fragmentShader: concreteFragment,
    uniforms: { opening },
  })
  const floor = new ShaderMaterial({
    vertexShader: surfaceVertex,
    fragmentShader: floorFragment,
    uniforms: { opening },
  })
  const source = new ShaderMaterial({ vertexShader: lightVertex, fragmentShader: sourceFragment })
  const haloSize = new Vector2(5.6, 6.8)
  const halo = new ShaderMaterial({
    vertexShader: lightVertex,
    fragmentShader: haloFragment,
    uniforms: { opening, size: { value: haloSize } },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })

  const side = new BoxGeometry(20, 10, wallDepth)
  const geometries = new Set<BufferGeometry>()

  function place(geometry: BufferGeometry, material: ShaderMaterial, x: number, y: number, z: number) {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    geometries.add(geometry)
    scene.add(mesh)
    return mesh
  }

  place(side, concrete, -10 - halfWidth, 5, -wallDepth / 2)
  place(side, concrete, 10 + halfWidth, 5, -wallDepth / 2)
  place(new BoxGeometry(halfWidth * 2, 7, wallDepth), concrete, 0, openingHeight + 3.5, -wallDepth / 2)
  place(new PlaneGeometry(60, 45), floor, 0, 0, 10).rotation.x = -Math.PI / 2
  place(new PlaneGeometry(1.5, 4.1), source, 0, 1.8, -2.35)
  place(new PlaneGeometry(haloSize.x, haloSize.y), halo, 0, openingHeight / 2, 0.012)

  return () => {
    for (const geometry of geometries) geometry.dispose()
    for (const material of [concrete, floor, source, halo]) material.dispose()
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
    host.dataset.renderer = 'webgl'

    if (offset.distanceToSquared(target) > 0.000001) requestDraw()
    else previousTime = 0
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return

    camera.aspect = width / height
    camera.fov = camera.aspect < 1 ? 46 : 40
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, interactive ? 1.65 : 1))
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
