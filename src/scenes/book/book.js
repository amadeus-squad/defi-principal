import * as THREE from 'three'

const WIDTH = 3
const HEIGHT = 3.6
const SEGMENTS = 28
const INK = '#ece8db'
const BLUE = '#4db6df'

function loadImage(src) {
  if (!src) return Promise.resolve(null)
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}

function wrapText(ctx, text, y, lineHeight) {
  let line = ''
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word
    if (line && ctx.measureText(candidate).width > 490) {
      ctx.fillText(line, 55, y)
      y += lineHeight
      if (y > 615) return
      line = word
    } else {
      line = candidate
    }
  }
  ctx.fillText(line, 55, y)
}

function drawPlate(ctx, image) {
  const scale = Math.min(490 / image.naturalWidth, 390 / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  ctx.drawImage(image, (600 - width) / 2, 170 + (390 - height) / 2, width, height)
}

function pageMaterial({ label, title, text, image }, back) {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Le dessin du livre est indisponible.')

  const background = ctx.createLinearGradient(0, 0, 600, 720)
  background.addColorStop(0, '#18191d')
  background.addColorStop(1, '#0b0b0d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 600, 720)
  ctx.strokeStyle = '#53545a'
  ctx.strokeRect(20, 20, 560, 680)
  ctx.fillStyle = BLUE
  ctx.font = '15px monospace'
  ctx.fillText(label, 55, 72)
  ctx.fillRect(55, 89, 490, 1)
  ctx.fillStyle = INK
  ctx.font = 'bold 26px monospace'
  wrapText(ctx, title, 130, 33)
  if (image) drawPlate(ctx, image)
  else if (text) {
    ctx.font = '18px monospace'
    wrapText(ctx, text, 300, 28)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  if (back) {
    texture.repeat.x = -1
    texture.offset.x = 1
  }
  return new THREE.MeshLambertMaterial({
    map: texture,
    side: back ? THREE.BackSide : THREE.FrontSide,
  })
}

function pose(leaf, count) {
  const progress = leaf.turn
  const angle = progress * Math.PI
  const bend = leaf.flex * Math.sin(angle)
  const offset = ((count - leaf.index) * (1 - progress) + leaf.index * progress) * 0.006
  const position = leaf.geometry.attributes.position
  let x = 0
  let z = 0
  for (let segment = 0; segment <= SEGMENTS; segment++) {
    if (segment > 0) {
      const tangent = angle - (bend * (segment - 0.5)) / SEGMENTS
      x += Math.cos(tangent) * WIDTH / SEGMENTS
      z += Math.sin(tangent) * WIDTH / SEGMENTS
    }
    position.setXYZ(segment, x, HEIGHT / 2, z + offset)
    position.setXYZ(segment + SEGMENTS + 1, x, -HEIGHT / 2, z + offset)
  }
  position.needsUpdate = true
  leaf.geometry.computeVertexNormals()
}

export function mountBook(container, { item, onError }) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  container.append(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
  const book = new THREE.Group()
  book.rotation.x = -0.28
  const light = new THREE.DirectionalLight(0xffffff, 0.45)
  light.position.set(-3, 4, 6)
  scene.add(book, light, new THREE.AmbientLight(0xffffff, 0.85))

  const controls = document.createElement('div')
  controls.className = 'museum-book__ui'
  const previous = document.createElement('button')
  const next = document.createElement('button')
  const status = document.createElement('span')
  previous.type = next.type = 'button'
  previous.textContent = '← Précédent'
  next.textContent = 'Suivant →'
  status.setAttribute('role', 'status')
  status.textContent = 'Chargement du livre…'
  previous.disabled = next.disabled = true
  controls.append(previous, status, next)
  container.append(controls)

  const leaves = []
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let current = 0
  let frame = 0
  let disposed = false

  function resize() {
    const width = container.clientWidth || window.innerWidth
    const height = container.clientHeight || window.innerHeight
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.position.z = Math.max(8, 12 / camera.aspect)
    camera.updateProjectionMatrix()
  }

  function draw() {
    let moving = false
    for (const leaf of leaves) {
      const target = leaf.index < current ? 1 : 0
      if (leaf.turn === target) continue
      const delta = target - leaf.turn
      leaf.turn = reduced || Math.abs(delta) < 0.008 ? target : leaf.turn + delta * 0.14
      pose(leaf, leaves.length)
      moving ||= leaf.turn !== target
    }
    book.position.x = (leaves.at(-1).turn + leaves[0].turn - 1) * WIDTH / 2
    renderer.render(scene, camera)
    frame = moving ? requestAnimationFrame(draw) : 0
  }

  function schedule() {
    if (!frame && leaves.length) frame = requestAnimationFrame(draw)
  }

  function updateControls() {
    previous.disabled = current === 0
    next.disabled = current === leaves.length
    if (current === 0) status.textContent = 'Couverture'
    else if (current === leaves.length) status.textContent = 'Dernière couverture'
    else status.textContent = `Pages ${current * 2 - 1}–${current * 2}`
  }

  function turn(direction) {
    const target = current + direction
    if (target < 0 || target > leaves.length) return
    current = target
    updateControls()
    schedule()
  }

  function onKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    turn(event.key === 'ArrowLeft' ? -1 : 1)
  }

  function onResize() {
    resize()
    schedule()
  }

  previous.addEventListener('click', () => turn(-1))
  next.addEventListener('click', () => turn(1))
  canvas.addEventListener('click', (event) => {
    const bounds = canvas.getBoundingClientRect()
    const rightSide = event.clientX >= bounds.left + bounds.width / 2
    turn(current === 0 || (current < leaves.length && rightSide) ? 1 : -1)
  })
  container.addEventListener('keydown', onKeyDown)
  window.addEventListener('resize', onResize)
  resize()

  async function start() {
    const [primary, detail] = await Promise.all([loadImage(item.image), loadImage(item.detailImage)])
    if (disposed) return
    const context = [item.countries, item.domain].filter(Boolean).join(' · ')
    const spreads = [
      [{ label: `ARCHIVES · ${item.year}`, title: item.title, text: context },
        { label: '01 · INVENTION', title: item.title, text: item.summary }],
      [{ label: '02 · ILLUSTRATION', title: item.title, image: primary },
        { label: '03 · IMPACT', title: 'Impact humain', text: item.impact }],
      [{ label: '04 · DÉTAIL', title: item.title, image: detail ?? primary },
        { label: 'FIN DU DOSSIER', title: item.title, text: item.kind === 'prospective' ? 'Scénario prospectif' : 'Archive historique' }],
    ]
    for (const [index, [front, back]] of spreads.entries()) {
      const geometry = new THREE.PlaneGeometry(WIDTH, HEIGHT, SEGMENTS, 1)
      const leaf = { geometry, index, turn: 0, flex: index === 1 ? 0.75 : 0.22 }
      leaves.push(leaf)
      book.add(new THREE.Mesh(geometry, pageMaterial(front, false)))
      book.add(new THREE.Mesh(geometry, pageMaterial(back, true)))
      pose(leaf, spreads.length)
    }
    updateControls()
    schedule()
  }

  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(frame)
    container.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('resize', onResize)
    for (const { geometry } of leaves) geometry.dispose()
    for (const mesh of book.children) {
      mesh.material.map.dispose()
      mesh.material.dispose()
    }
    renderer.dispose()
    canvas.remove()
    controls.remove()
  }

  void start().catch(() => {
    if (disposed) return
    dispose()
    onError()
  })
  return dispose
}
