import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three'
import { mountCursorScene } from './cursorScene'
import { portalFragment, portalVertex } from './portalMaterial'

const halfWidth = 0.36
const openingHeight = 4.1
const wallDepth = 0.55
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

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const scene = new Scene()
    scene.background = new Color(0x080809)
    return {
      scene,
      view: { height: 1.58, distance: 8.8, targetHeight: 1.65, desktopFov: 40, mobileFov: 46 },
      dispose: buildPortal(scene),
    }
  })
}
