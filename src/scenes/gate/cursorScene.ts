import { MathUtils, PerspectiveCamera, Vector2, WebGLRenderer } from 'three'
import type { Scene, ToneMapping } from 'three'

interface SceneView {
  height: number
  distance: number
  targetHeight: number
  desktopFov: number
  mobileFov: number
  /** Optional far plane for wide, foggy environments. */
  far?: number
  /**
   * Switches the camera from look-at framing to a fixed eye that rotates
   * toward the pointer (yaw/pitch in radians).
   */
  look?: { pitch: number; yawRange: number; pitchRange: number }
  /** Tone mapping for scenes lit with physical lights. */
  toneMapping?: ToneMapping
}

const POINTER_X = 0.31
const POINTER_Y = 0.18

interface CursorScene {
  scene: Scene
  view: SceneView
  entrance?: { travel: number; travelMs: number }
  animate?(seconds: number, ndc: Vector2, camera: PerspectiveCamera): void
  onClick?(ndc: Vector2, camera: PerspectiveCamera): void
  /** Runs before every render, even when reduced motion stops the animation loop. */
  beforeRender?(camera: PerspectiveCamera): void
  resize?(camera: PerspectiveCamera): void
  dispose(): void
}

export interface MountedCursorScene {
  enter(startedAt: number): void
  dispose(): void
}

export function mountCursorScene(
  host: HTMLDivElement,
  interactive: boolean,
  createScene: (requestDraw: () => void) => CursorScene,
): MountedCursorScene | undefined {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  if (!context) return

  let frame: number | null = null
  let previousTime = 0
  let available = true
  let entryAt: number | undefined

  const renderer = new WebGLRenderer({ canvas, context, antialias: true })
  const { scene, view, entrance, animate, onClick, beforeRender, dispose, resize: resizeScene } = createScene(requestDraw)
  if (view.toneMapping !== undefined) renderer.toneMapping = view.toneMapping
  const camera = new PerspectiveCamera(view.desktopFov, 1, 0.1, view.far ?? 60)
  camera.rotation.order = 'YXZ'
  const target = new Vector2()
  const offset = new Vector2()
  const pointerNdc = new Vector2(9, 9)
  const input = host.closest('main') ?? host.parentElement ?? host
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function requestDraw() {
    if (frame === null && available) frame = requestAnimationFrame(draw)
  }

  function draw(time: number) {
    frame = null
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 1 / 60
    previousTime = time
    offset.x = MathUtils.damp(offset.x, target.x, 6.5, delta)
    offset.y = MathUtils.damp(offset.y, target.y, 6.5, delta)

    const startedAt = entryAt
    const movingIn = entrance && startedAt !== undefined && !reducedMotion.matches
    const progress = movingIn ? MathUtils.clamp((time - startedAt) / entrance.travelMs, 0, 1) : 0
    const distance = view.distance - (entrance ? progress * entrance.travel : 0)
    const looping = animate !== undefined && !reducedMotion.matches
    if (looping) animate(time / 1000, pointerNdc, camera)
    if (view.look) {
      camera.position.set(0, view.height, distance)
      camera.rotation.set(
        view.look.pitch + (offset.y / POINTER_Y) * view.look.pitchRange,
        -(offset.x / POINTER_X) * view.look.yawRange,
        0,
      )
    } else {
      camera.position.set(offset.x, view.height + offset.y, distance)
      camera.lookAt(offset.x * 0.24, view.targetHeight + offset.y * 0.24, 0)
    }
    beforeRender?.(camera)
    renderer.render(scene, camera)
    if (host.dataset.renderer !== 'webgl') host.dataset.renderer = 'webgl'

    if (looping || (movingIn && progress < 1) || offset.distanceToSquared(target) > 0.000001) requestDraw()
    else previousTime = 0
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return

    camera.aspect = width / height
    camera.fov = camera.aspect < 1 ? view.mobileFov : view.desktopFov
    camera.updateProjectionMatrix()
    resizeScene?.(camera)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, interactive ? 1.25 : 1))
    renderer.setSize(width, height, false)
    requestDraw()
  }

  function followPointer(event: PointerEvent) {
    const bounds = host.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const x = MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1)
    const y = MathUtils.clamp(1 - (event.clientY - bounds.top) / bounds.height * 2, -1, 1)
    pointerNdc.set(x, y)

    if (!interactive || reducedMotion.matches || event.pointerType === 'touch') return
    target.set(x * POINTER_X, y * POINTER_Y)
    requestDraw()
  }

  function handleClick(event: MouseEvent) {
    // Only clicks on the scene itself pick objects; buttons and dialogs above it do not.
    if (!interactive || !onClick || !host.contains(event.target as Node)) return
    const bounds = host.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const x = MathUtils.clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1)
    const y = MathUtils.clamp(1 - (event.clientY - bounds.top) / bounds.height * 2, -1, 1)
    onClick(new Vector2(x, y), camera)
    // A still scene (reduced motion) has no loop, so draw what the click changed.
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
  input.addEventListener('click', handleClick)
  canvas.addEventListener('webglcontextlost', showFallback)
  canvas.addEventListener('webglcontextrestored', resumeRendering)
  reducedMotion.addEventListener('change', centerCamera)
  resize()

  return {
    enter(startedAt) {
      if (!entrance || !interactive || reducedMotion.matches || entryAt !== undefined) return
      entryAt = startedAt
      requestDraw()
    },
    dispose() {
      showFallback()
      observer.disconnect()
      input.removeEventListener('pointermove', followPointer)
      input.removeEventListener('pointerleave', centerCamera)
      input.removeEventListener('click', handleClick)
      canvas.removeEventListener('webglcontextlost', showFallback)
      canvas.removeEventListener('webglcontextrestored', resumeRendering)
      reducedMotion.removeEventListener('change', centerCamera)
      dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
