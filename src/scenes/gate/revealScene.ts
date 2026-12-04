import {
  CanvasTexture,
  Color,
  FogExp2,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
} from 'three'
import { mountCursorScene } from './cursorScene'

const fogColor = 0x090b10
const worldSize = 150
const cellCount = 48
const view = {
  height: 9,
  distance: 0,
  targetHeight: 0,
  desktopFov: 65,
  mobileFov: 65,
  far: 400,
  look: { pitch: -0.38, yawRange: 0.16, pitchRange: 0.07 },
}

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

/**
 * Paints the ground from `playground/lobby/Empty dark space.html`: an
 * imperfect grid with broken segments, faint patches and dark smudges.
 */
function groundTexture() {
  const size = window.innerWidth < 640 ? 2048 : 4096
  const scale = size / 4096
  const step = size / cellCount
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  const random = seeded(7)

  ctx.fillStyle = '#0b0d12'
  ctx.fillRect(0, 0, size, size)

  // Subtle grain so the dark floor is not perfectly flat.
  const grains = Math.round(60000 * scale * scale)
  const grainSize = Math.max(1, Math.round(2 * scale))
  for (let index = 0; index < grains; index++) {
    ctx.fillStyle = `rgba(255,255,255,${random() * 0.025})`
    ctx.fillRect(random() * size, random() * size, grainSize, grainSize)
  }

  const drawLine = (horizontal: boolean, index: number) => {
    const position = index * step
    let base = 0.16 + random() * 0.3
    if (random() < 0.3) base *= 0.18
    if (random() < 0.08) base = 0.02
    let cursor = -random() * 200 * scale

    while (cursor < size) {
      const length = (40 + random() * 420) * scale
      const gap = random() < 0.22 ? (10 + random() * 120) * scale : 0
      const alpha = base * (0.35 + random() * 0.9)
      ctx.strokeStyle = `rgba(150,170,200,${Math.min(alpha, 0.6)})`
      ctx.lineWidth = random() < 0.12 ? 3 : 2
      ctx.beginPath()
      if (horizontal) {
        ctx.moveTo(cursor, position)
        ctx.lineTo(cursor + length, position + (random() - 0.5) * 0.8)
      } else {
        ctx.moveTo(position, cursor)
        ctx.lineTo(position + (random() - 0.5) * 0.8, cursor + length)
      }
      ctx.stroke()
      cursor += length + gap
    }
  }

  for (let index = 0; index <= cellCount; index++) {
    drawLine(true, index)
    drawLine(false, index)
  }

  const paintBlobs = (count: number, minRadius: number, radiusRange: number, color: () => string, clear: string) => {
    for (let index = 0; index < count; index++) {
      const x = random() * size
      const y = random() * size
      const radius = (minRadius + random() * radiusRange) * scale
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, color())
      gradient.addColorStop(1, clear)
      ctx.fillStyle = gradient
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  }

  // Dark smudges swallow parts of the grid.
  paintBlobs(Math.round(70 * scale * scale), 120, 380, () => `rgba(8,9,13,${0.35 + random() * 0.55})`, 'rgba(8,9,13,0)')

  // Faint lighter patches keep the surface uneven.
  paintBlobs(Math.round(30 * scale * scale), 200, 400, () => 'rgba(60,75,100,0.05)', 'rgba(60,75,100,0)')

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const texture = groundTexture()
    const ground = new Mesh(
      new PlaneGeometry(worldSize, worldSize),
      new MeshBasicMaterial({ map: texture }),
    )
    ground.rotation.x = -Math.PI / 2

    const orbBaseY = 5.6
    const orb = new Mesh(
      new SphereGeometry(0.32, 32, 24),
      new MeshBasicMaterial({ color: 0xdce7f0, fog: true }),
    )
    orb.position.set(0, orbBaseY, -13)

    const scene = new Scene()
    scene.background = new Color(fogColor)
    scene.fog = new FogExp2(fogColor, 0.026)
    scene.add(ground, orb)

    return {
      scene,
      view,
      animate(seconds: number) {
        orb.position.y = orbBaseY + Math.sin(seconds * 1.4) * 0.35
        const pulse = 1.15 + Math.sin(seconds * 1.1) * 0.15
        orb.scale.setScalar(pulse)
      },
      dispose() {
        ground.geometry.dispose()
        ground.material.dispose()
        texture.dispose()
        orb.geometry.dispose()
        orb.material.dispose()
      },
    }
  })
}
