import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Fog,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { mountCursorScene } from './cursorScene'

const view = { height: 0.55, distance: 7.5, targetHeight: -0.3, desktopFov: 38, mobileFov: 44 }
const floorHeight = -1.35
const reach = 10
const farZ = view.distance - reach
const nearZ = view.distance - 0.55
const haze = new Color(0x0e1a24)

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function lineMesh(positions: number[], colors: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const material = new LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  return new LineSegments(geometry, material)
}

function skyDome() {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vec3 direction = normalize(vDirection);
        float height = smoothstep(-0.9, 0.95, direction.y);
        vec3 color = mix(vec3(0.016, 0.028, 0.040), vec3(0.026, 0.048, 0.070), height);
        float band = exp(-pow((direction.y - 0.015) * 6.5, 2.0));
        color += vec3(0.045, 0.072, 0.094) * band;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  })
  const dome = new Mesh(new SphereGeometry(40, 32, 20), material)
  dome.renderOrder = -1
  return dome
}

function floorGrid() {
  const random = seeded(0x5eed2046)
  const positions: number[] = []
  const colors: number[] = []
  const palette = [
    new Color(0x9aa8b2),
    new Color(0x79858d),
    new Color(0x64727d),
    new Color(0x746b5c),
    new Color(0x4e5a63),
  ]

  function depthFade(z: number) {
    const distance = view.distance - z
    return MathUtils.clamp((reach - distance) / (reach - 3), 0.05, 1)
  }

  function segment(x1: number, z1: number, x2: number, z2: number, tint: Color, strength: number) {
    positions.push(x1, floorHeight, z1, x2, floorHeight, z2)
    for (const z of [z1, z2]) {
      const tone = tint.clone().multiplyScalar(depthFade(z) * strength)
      colors.push(tone.r, tone.g, tone.b)
    }
  }

  // Lines running away from the visitor: some fade early, some wobble, some are missing.
  for (let index = -18; index <= 18; index++) {
    const baseX = index * 0.45
    const drift = (random() - 0.5) * 0.4
    const tint = palette[Math.floor(random() * palette.length)].clone()
    const defined = random() < 0.28
    const strength = defined ? 0.85 + random() * 0.5 : 0.18 + random() * 0.55
    const endZ = random() < 0.24 ? farZ + 0.6 + random() * 2.6 : farZ
    let z = nearZ

    while (z > endZ) {
      const z2 = Math.max(endZ, z - (0.35 + random() * 2.4))
      const wobbleA = Math.sin(z * 1.7 + index) * 0.02 + drift * 0.22
      const wobbleB = Math.sin(z2 * 1.7 + index) * 0.02 + drift * 0.22
      segment(baseX + wobbleA, z, baseX + wobbleB, z2, tint, strength * (0.55 + random() * 0.65))
      z = z2 - (random() < 0.35 ? 0.15 + random() * 0.9 : 0)
    }
  }

  // Cross lines: irregular spacing, broken runs and uneven tones.
  let z = nearZ
  while (z > farZ + 0.3) {
    z -= 0.55 + random() * 0.85
    if (random() < 0.18) continue

    const width = 6.5 + random() * 8
    const tint = palette[Math.floor(random() * palette.length)]
    const strength = random() < 0.2 ? 0.65 + random() * 0.55 : 0.16 + random() * 0.5
    let x = -width

    while (x < width) {
      const x2 = Math.min(width, x + 0.8 + random() * 3.5)
      if (random() > 0.22) {
        const jitter = (random() - 0.5) * 0.05
        segment(x, z + jitter, x2, z + (random() - 0.5) * 0.05, tint, strength)
      }
      x = x2 + (random() < 0.25 ? 0.2 + random() * 1.2 : 0)
    }
  }

  return lineMesh(positions, colors)
}

function fogBank(random: () => number) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable')

  for (let index = 0; index < 9; index++) {
    const x = 90 + random() * 332
    const y = 70 + random() * 116
    const radius = 60 + random() * 120
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, canvas.width, canvas.height)
  }

  const texture = new CanvasTexture(canvas)
  const banks = [
    { x: 0, y: floorHeight + 0.62, z: farZ, width: 34, height: 1.5, opacity: 0.6 },
    { x: -6, y: floorHeight + 0.42, z: farZ + 0.5, width: 19, height: 1.05, opacity: 0.42 },
    { x: 6.5, y: floorHeight + 0.38, z: farZ + 0.8, width: 17, height: 0.95, opacity: 0.36 },
  ]

  const group = new Group()
  for (const bank of banks) {
    const material = new MeshBasicMaterial({
      map: texture,
      color: 0x8198a8,
      transparent: true,
      opacity: bank.opacity,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    const plane = new Mesh(new PlaneGeometry(bank.width, bank.height), material)
    plane.position.set(bank.x, bank.y, bank.z)
    group.add(plane)
  }

  return { group, texture }
}

function dustField() {
  const random = seeded(0xa4d0)
  const count = 120
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const speeds = new Float32Array(count)
  const pale = new Color(0x8ba2b3)
  const gold = new Color(0xc5a273)
  const color = new Color()

  for (let index = 0; index < count; index++) {
    positions[index * 3] = (random() - 0.5) * 15
    positions[index * 3 + 1] = floorHeight + random() * 4.5
    positions[index * 3 + 2] = farZ + random() * (nearZ - farZ)
    color.lerpColors(pale, gold, random() * 0.4)
    colors.set([color.r, color.g, color.b], index * 3)
    speeds[index] = 0.06 + random() * 0.14
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  const material = new PointsMaterial({
    size: 0.035,
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  return { points, speeds }
}

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const floor = floorGrid()
    const fog = fogBank(seeded(0xf060))
    const dust = dustField()

    const scene = new Scene()
    scene.background = new Color('#070b11')
    scene.fog = new Fog(haze, 6.2, 10.6)
    const sky = skyDome()
    scene.add(sky, floor, fog.group, dust.points)

    const positions = dust.points.geometry.getAttribute('position') as BufferAttribute
    const fogOpacity = [0.6, 0.42, 0.36]

    return {
      scene,
      view,
      animate(seconds: number) {
        for (let index = 0; index < positions.count; index++) {
          const y = positions.getY(index) + dust.speeds[index] * 0.0014
          positions.setY(index, y > floorHeight + 4.5 ? floorHeight : y)
          positions.setX(index, positions.getX(index) + Math.sin(seconds * 0.3 + index) * 0.0005)
        }
        positions.needsUpdate = true

        fog.group.children.forEach((plane, index) => {
          if (plane instanceof Mesh && plane.material instanceof MeshBasicMaterial) {
            plane.material.opacity = fogOpacity[index] + Math.sin(seconds * 0.18 + index) * 0.035
          }
        })
      },
      dispose() {
        sky.geometry.dispose()
        ;(sky.material as ShaderMaterial).dispose()
        floor.geometry.dispose()
        floor.material.dispose()
        fog.group.children.forEach((plane) => {
          if (plane instanceof Mesh) {
            plane.geometry.dispose()
            plane.material.dispose()
          }
        })
        fog.texture.dispose()
        dust.points.geometry.dispose()
        dust.points.material.dispose()
      },
    }
  })
}
