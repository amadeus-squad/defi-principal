import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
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

const view = { height: 0.15, distance: 7.5, targetHeight: 0.42, desktopFov: 38, mobileFov: 44 }
const floorHeight = -1.35
const globeRadius = 2
type Point = [number, number, number]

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
        float height = smoothstep(-0.85, 0.95, direction.y);
        vec3 color = mix(vec3(0.010, 0.018, 0.030), vec3(0.032, 0.060, 0.086), height);
        float glow = exp(-pow(length(direction.xy - vec2(0.0, 0.10)) * 2.15, 2.0));
        color += vec3(0.045, 0.095, 0.135) * glow;
        float warmth = exp(-pow((direction.y + 0.24) * 5.2, 2.0)) * exp(-pow(direction.x * 2.4, 2.0));
        color += vec3(0.085, 0.052, 0.022) * warmth;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  })
  const dome = new Mesh(new SphereGeometry(40, 32, 20), material)
  dome.renderOrder = -1
  return dome
}

function floorGrid() {
  const positions: number[] = []
  const colors: number[] = []
  const far = new Color(0x0b1119)
  const near = new Color(0x60727f)
  const warm = new Color(0x8a6638)
  const color = new Color()

  function tint(z: number, x = 0) {
    const depth = MathUtils.clamp((z + 38) / 44, 0, 1)
    color.lerpColors(far, near, depth * depth)
    color.lerp(warm, Math.exp(-Math.abs(x) * 0.22) * 0.14 * depth)
    return color
  }

  function push(x: number, z: number, tone: Color) {
    positions.push(x, floorHeight, z)
    colors.push(tone.r, tone.g, tone.b)
  }

  // Lines running towards the horizon: denser and brighter through the centre.
  for (let line = -16; line <= 16; line++) {
    const x = line * 0.5
    const boost = 1 + 0.55 * Math.exp(-Math.abs(x) * 0.42)
    const stops = [6.5, 2, -4, -10, -18, -28, -38]
    for (let index = 0; index < stops.length - 1; index++) {
      const start = stops[index]
      const end = stops[index + 1]
      for (const z of [start, end]) {
        const tone = tint(z, x).clone().multiplyScalar(boost)
        push(x, z, tone)
      }
    }
  }

  // Cross lines turn the floor into a receding grid.
  for (let z = -38; z <= 6; z += 2) {
    const tone = tint(z)
    push(-15, z, tone)
    push(15, z, tone)
  }

  const horizon = new Color(0x18242e)
  push(-30, -38, horizon)
  push(30, -38, horizon)

  return lineMesh(positions, colors)
}

function centerGlow() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable')
  const gradient = context.createRadialGradient(128, 64, 0, 128, 64, 128)
  gradient.addColorStop(0, 'rgba(201, 161, 90, 0.42)')
  gradient.addColorStop(0.35, 'rgba(160, 112, 54, 0.16)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 256, 128)

  const texture = new CanvasTexture(canvas)
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const glow = new Mesh(new PlaneGeometry(12, 4), material)
  glow.rotation.x = -Math.PI / 2
  glow.position.set(0, floorHeight + 0.02, -7)
  return glow
}

function wireGlobe() {
  const group = new Group()
  const positions: number[] = []
  const colors: number[] = []
  const near = new Color(0x93a5b3)
  const far = new Color(0x232f3a)
  const color = new Color()

  function point(latitude: number, longitude: number): Point {
    const ring = globeRadius * Math.cos(latitude)
    return [ring * Math.sin(longitude), globeRadius * Math.sin(latitude), ring * Math.cos(longitude)]
  }

  function trace(pointAt: (progress: number) => Point, steps: number) {
    let previous = pointAt(0)
    for (let index = 1; index <= steps; index++) {
      const next = pointAt(index / steps)
      for (const vertex of [previous, next]) {
        positions.push(...vertex)
        color.lerpColors(far, near, MathUtils.clamp((vertex[2] / globeRadius + 1) / 2, 0, 1))
        colors.push(color.r, color.g, color.b)
      }
      previous = next
    }
  }

  for (let meridian = 0; meridian < 14; meridian++) {
    const longitude = (meridian + 0.5) * Math.PI / 7
    trace((progress) => point((progress - 0.5) * Math.PI, longitude), 36)
  }
  for (let parallel = -3; parallel <= 3; parallel++) {
    const latitude = parallel * Math.PI / 9
    trace((progress) => point(latitude, progress * Math.PI * 2), 72)
  }

  const core = new Mesh(
    new SphereGeometry(globeRadius * 0.93, 40, 28),
    new MeshBasicMaterial({ color: 0x060a10 }),
  )

  const atmosphere = new Mesh(
    new SphereGeometry(globeRadius * 1.14, 40, 28),
    new ShaderMaterial({
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { tint: { value: new Color(0x4f7f9c) } },
      vertexShader: /* glsl */ `
        varying float vRim;
        void main() {
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vec3 normal = normalize(normalMatrix * normal);
          vec3 direction = normalize(-viewPosition.xyz);
          vRim = pow(1.0 - abs(dot(normal, direction)), 2.6);
          gl_Position = projectionMatrix * viewPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vRim;
        uniform vec3 tint;
        void main() {
          gl_FragColor = vec4(tint * vRim, vRim * 0.5);
        }
      `,
    }),
  )

  const lines = lineMesh(positions, colors)
  group.add(core, lines, atmosphere)
  group.position.set(0, 0.45, -7.2)
  return { group, atmosphere }
}

function dustField() {
  const count = 150
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const speeds = new Float32Array(count)
  const pale = new Color(0x9db6c8)
  const gold = new Color(0xd8b07a)
  const color = new Color()

  for (let index = 0; index < count; index++) {
    positions[index * 3] = (Math.random() - 0.5) * 17
    positions[index * 3 + 1] = floorHeight + Math.random() * 6
    positions[index * 3 + 2] = -11 + Math.random() * 15
    color.lerpColors(pale, gold, Math.random() * 0.45)
    colors.set([color.r, color.g, color.b], index * 3)
    speeds[index] = 0.08 + Math.random() * 0.16
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  const material = new PointsMaterial({
    size: 0.04,
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  return { points, speeds }
}

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const glow = centerGlow()
    const floor = floorGrid()
    const globe = wireGlobe()
    const dust = dustField()

    const scene = new Scene()
    scene.background = new Color('#05070b')
    const sky = skyDome()
    scene.add(sky, glow, floor, globe.group, dust.points)

    const positions = dust.points.geometry.getAttribute('position') as BufferAttribute

    return {
      scene,
      view,
      animate(seconds: number) {
        globe.group.rotation.y = seconds * 0.055
        const shimmer = 0.46 + Math.sin(seconds * 0.9) * 0.06
        globe.atmosphere.material.opacity = shimmer

        for (let index = 0; index < positions.count; index++) {
          const y = positions.getY(index) + dust.speeds[index] * 0.0016
          positions.setY(index, y > floorHeight + 6 ? floorHeight : y)
          positions.setX(index, positions.getX(index) + Math.sin(seconds * 0.35 + index) * 0.0006)
        }
        positions.needsUpdate = true
      },
      resize(camera) {
        floor.scale.x = MathUtils.clamp(camera.aspect * 0.9, 1, 1.8)
      },
      dispose() {
        sky.geometry.dispose()
        ;(sky.material as ShaderMaterial).dispose()
        glow.geometry.dispose()
        glow.material.map?.dispose()
        glow.material.dispose()
        floor.geometry.dispose()
        floor.material.dispose()
        globe.group.traverse((object) => {
          if (object instanceof Mesh || object instanceof LineSegments) {
            object.geometry.dispose()
            const material = object.material
            if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
            else material.dispose()
          }
        })
        dust.points.geometry.dispose()
        dust.points.material.dispose()
      },
    }
  })
}
