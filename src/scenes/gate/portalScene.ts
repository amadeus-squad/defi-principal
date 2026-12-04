import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three'
import { mountCursorScene } from './cursorScene'
import { gateEntry } from './gateEntry'
import { portalFragment, portalVertex } from './portalMaterial'

const floorHeight = -3.2
const slitBottom = floorHeight + 0.3
const slitHeight = 8.2
const slitHalfWidth = 0.85
const surfaces = { slit: 0, slab: 1, floor: 2, haze: 3 } as const
type Point = [number, number, number]

function buildChamber() {
  const positions: number[] = []
  const colors: number[] = []
  const surfaceKinds: number[] = []
  const indices: number[] = []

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

  function slab(x: number, z: number, width: number, tint: number) {
    const left = x - width / 2
    const right = x + width / 2
    const front = z + 0.29
    const back = z - 0.29
    const top = 8.5

    quad('slab', tint, [left, floorHeight, front], [right, floorHeight, front], [right, top, front], [left, top, front])
    quad('slab', 0x13100d, [left, floorHeight, back], [left, floorHeight, front], [left, top, front], [left, top, back])
    quad('slab', 0x13100d, [right, floorHeight, front], [right, floorHeight, back], [right, top, back], [right, top, front])
  }

  quad('floor', 0x141311, [-32, floorHeight, -24], [32, floorHeight, -24], [32, floorHeight, 18], [-32, floorHeight, 18])
  const slitTop = slitBottom + slitHeight
  quad('slit', 0xffffff, [-slitHalfWidth, slitBottom, 0], [slitHalfWidth, slitBottom, 0], [slitHalfWidth, slitTop, 0], [-slitHalfWidth, slitTop, 0])

  for (const side of [-1, 1]) {
    slab(side * 3.4, -4.3, 2.5, 0x090808)
    slab(side * 8.5, -2.0, 4.5, 0x0c0b09)
    slab(side * 5.0, -1.12, 3.4, 0x0c0a08)
    slab(side * 2.6, -0.31, 2.2, 0x0d0b09)
  }

  // A single translucent layer provides both the light around the slit and low haze.
  quad('haze', 0xffffff, [-20, floorHeight, 0.08], [20, floorHeight, 0.08], [20, 7, 0.08], [-20, 7, 0.08])

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('surface', new Float32BufferAttribute(surfaceKinds, 1))
  geometry.setIndex(indices)
  const material = new ShaderMaterial({
    vertexShader: portalVertex,
    fragmentShader: portalFragment,
    uniforms: {
      aperture: { value: new Vector2(slitHalfWidth, slitHeight) },
      floorHeight: { value: floorHeight },
      slitBottom: { value: slitBottom },
    },
    vertexColors: true,
    side: DoubleSide,
    transparent: true,
    forceSinglePass: true,
  })

  return new Mesh(geometry, material)
}

function buildDust() {
  const positions: number[] = []
  let seed = 2046
  function sample() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }

  for (let index = 0; index < 185; index++) {
    positions.push((sample() - 0.5) * 16, floorHeight + sample() * 9, -1 + sample() * 5)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  return new Points(geometry, new PointsMaterial({
    color: 0xcfa466,
    size: 0.022,
    transparent: true,
    opacity: 0.70,
    depthWrite: false,
  }))
}

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const scene = new Scene()
    scene.background = new Color(0x050607)
    const chamber = buildChamber()
    const dust = interactive ? buildDust() : null
    scene.add(chamber)
    if (dust) scene.add(dust)

    return {
      scene,
      view: { height: 0.2, distance: 11, targetHeight: 0.3, desktopFov: 42, mobileFov: 45 },
      entrance: gateEntry,
      dispose() {
        chamber.geometry.dispose()
        chamber.material.dispose()
        dust?.geometry.dispose()
        dust?.material.dispose()
      },
    }
  })
}
