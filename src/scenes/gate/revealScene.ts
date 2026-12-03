import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
} from 'three'
import { mountCursorScene } from './cursorScene'

const view = { height: 0, distance: 7.5, targetHeight: 0, desktopFov: 38, mobileFov: 38 }
const floorHeight = -1.16
type Point = [number, number, number]

function lineMesh(positions: number[], colors: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  return new LineSegments(geometry, material)
}

function floorLines() {
  const positions: number[] = []
  const colors: number[] = []
  const segments = [[-31, -7], [-7, 1], [1, 6.7]]
  const tones = [0x0a1017, 0x252c34, 0x414951, 0x626973].map((color) => new Color(color))

  for (let line = -4; line <= 4; line++) {
    const x = line / 4
    for (const [index, [far, near]] of segments.entries()) {
      positions.push(x, floorHeight, far, x, floorHeight, near)
      const farColor = tones[index]
      const nearColor = tones[index + 1]
      colors.push(farColor.r, farColor.g, farColor.b, nearColor.r, nearColor.g, nearColor.b)
    }
  }

  return lineMesh(positions, colors)
}

function sphereLines() {
  const positions: number[] = []
  const colors: number[] = []
  const radius = 1.67
  const near = new Color(0x464b52)
  const far = new Color(0x1b222a)
  const color = new Color()

  function point(latitude: number, longitude: number): Point {
    const ring = radius * Math.cos(latitude)
    return [ring * Math.sin(longitude), radius * Math.sin(latitude), ring * Math.cos(longitude)]
  }

  function trace(pointAt: (progress: number) => Point, steps: number) {
    let previous = pointAt(0)
    for (let index = 1; index <= steps; index++) {
      const next = pointAt(index / steps)
      for (const vertex of [previous, next]) {
        positions.push(...vertex)
        color.lerpColors(far, near, (vertex[2] / radius + 1) / 2)
        colors.push(color.r, color.g, color.b)
      }
      previous = next
    }
  }

  for (let meridian = 0; meridian < 12; meridian++) {
    const longitude = (meridian + 0.5) * Math.PI / 6
    trace((progress) => point((progress - 0.5) * Math.PI, longitude), 32)
  }
  for (let parallel = -3; parallel <= 3; parallel++) {
    const latitude = parallel * Math.PI / 9
    trace((progress) => point(latitude, progress * Math.PI * 2), 64)
  }

  const globe = lineMesh(positions, colors)
  globe.position.set(0, 0.59, -4.1)
  return globe
}

function titleTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 480
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas text is unavailable')

  context.font = '600 430px system-ui, sans-serif'
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  const metrics = context.measureText('2046')
  const baseline = canvas.height / 2 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
  const left = (canvas.width - metrics.width) / 2
  context.fillStyle = '#ffa873'
  context.fillText('20', left, baseline)
  context.fillStyle = '#a2d8ff'
  context.fillText('46', left + context.measureText('20').width, baseline)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const texture = titleTexture()
    const geometry = new PlaneGeometry(1, 1)
    const material = new MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.03, toneMapped: false })
    const title = new Mesh(geometry, material)
    title.position.y = 1.22
    const floor = floorLines()
    const globe = sphereLines()

    const scene = new Scene()
    scene.background = new Color('#070b11')
    scene.add(floor, globe, title)

    return {
      scene,
      view,
      resize(camera) {
        const visibleHeight = 2 * view.distance * Math.tan(MathUtils.degToRad(camera.fov / 2))
        const width = Math.min(4.75, visibleHeight * camera.aspect * 0.9)
        title.scale.set(width, width * texture.image.height / texture.image.width, 1)
        floor.scale.x = -floorHeight * camera.aspect / 3
      },
      dispose() {
        texture.dispose()
        geometry.dispose()
        material.dispose()
        floor.geometry.dispose()
        floor.material.dispose()
        globe.geometry.dispose()
        globe.material.dispose()
      },
    }
  })
}
