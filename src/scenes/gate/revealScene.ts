import {
  CanvasTexture,
  Color,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
} from 'three'
import { mountCursorScene } from './cursorScene'

const view = { height: 0, distance: 7.5, targetHeight: 0, desktopFov: 38, mobileFov: 38 }

function titleTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 480
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas text is unavailable')

  const gradient = context.createLinearGradient(0, 70, 0, 395)
  gradient.addColorStop(0, '#f1fbff')
  gradient.addColorStop(1, '#b8d7e8')
  context.font = '600 430px system-ui, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = gradient
  const year = '2046'
  const metrics = context.measureText(year)
  const baseline = canvas.height / 2 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
  context.fillText(year, canvas.width / 2, baseline)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function mountScene(host: HTMLDivElement, interactive: boolean) {
  return mountCursorScene(host, interactive, () => {
    const texture = titleTexture()
    const geometry = new PlaneGeometry(1, 1)
    const material = new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false })
    const title = new Mesh(geometry, material)
    title.position.y = 0.36

    const scene = new Scene()
    scene.background = new Color('#070b11')
    scene.add(title)

    return {
      scene,
      view,
      resize(camera) {
        const visibleHeight = 2 * view.distance * Math.tan(MathUtils.degToRad(camera.fov / 2))
        const width = Math.min(5.4, visibleHeight * camera.aspect * 0.93)
        title.scale.set(width, width * texture.image.height / texture.image.width, 1)
      },
      dispose() {
        texture.dispose()
        geometry.dispose()
        material.dispose()
      },
    }
  })
}
