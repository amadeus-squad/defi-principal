import {
  CanvasTexture,
  Color,
  EdgesGeometry,
  FogExp2,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Raycaster,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three'
import type { PerspectiveCamera } from 'three'
import { mountCursorScene } from './cursorScene'
import type { DiscoveryCard } from './SceneCanvas'

const CARD_DATA: DiscoveryCard[] = [
  { image: '/images/discovery/image1.jpg', title: 'Alambic solaire modulaire', year: 2027, future: true, domain: 'Énergie', countries: 'FR · SN', brief: 'Un distillateur solaire simple à réparer, pensé pour produire de l’eau potable avec des matériaux locaux.', impact: 'Pourrait réduire la dépendance aux sources d’eau non traitées dans les zones isolées.' },
  { image: '/images/discovery/image2.webp', title: 'CRISPR-Cas9', year: 2029, future: true, domain: 'Santé', countries: 'US · FR · DE', brief: 'Un outil de ciseaux moléculaires qui a rendu l’édition du génome plus précise et plus accessible.', impact: 'Ouvre la voie à des thérapies ciblées, avec des enjeux éthiques majeurs à encadrer.' },
  { image: '/images/discovery/image3.jpg', title: 'Canopée de brouillard', year: 2031, future: true, domain: 'Environnement', countries: 'MA · CL · ES', brief: 'Un treillis atmosphérique capte l’humidité de l’air pour alimenter de petits réseaux d’eau locaux.', impact: 'Pourrait sécuriser l’accès à l’eau si les coûts de maintenance restent bas.' },
  { image: '/images/discovery/image4.jpg', title: 'Réseau de lanternes marines', year: 2033, future: true, domain: 'Énergie', countries: 'PT · BR', brief: 'Des bouées lumineuses à faible impact transforment les marées en éclairage côtier résilient.', impact: 'Renforcerait la sécurité littorale sans étendre les réseaux électriques lourds.' },
  { image: '/images/discovery/image5.jpg', title: 'Dôme mycélien porteur', year: 2035, future: true, domain: 'Matériaux', countries: 'NL · IN', brief: 'Une structure cultivée à base de mycélium offre un abri léger, isolant et réparable.', impact: 'Pourrait réduire l’empreinte carbone de la construction d’urgence.' },
  { image: '/images/discovery/image6.jpg', title: 'Foldscope', year: 2038, future: true, domain: 'Éducation', countries: 'US · IN', brief: 'Un microscope en papier plié, peu coûteux, qui met l’observation scientifique à portée de main.', impact: 'Élargit l’accès à la découverte scientifique dans les écoles et terrains isolés.' },
  { image: '/images/discovery/image7.jpg', title: 'Verger flottant', year: 2041, future: true, domain: 'Alimentation', countries: 'BD · VN', brief: 'Des barges agricoles modulaires cultivent fruits et plantes sur des zones inondables.', impact: 'Aiderait les communautés delta à maintenir une production alimentaire stable.' },
  { image: '/images/discovery/image8.jpg', title: 'Grille bio-luminescente', year: 2044, future: true, domain: 'Mobilité', countries: 'JP · DK', brief: 'Un réseau urbain doux utilise la bio-luminescence pour signaler les chemins la nuit.', impact: 'Pourrait diminuer la consommation d’éclairage tout en apaisant l’espace public.' },
  { image: '/images/discovery/image9.jpg', title: 'Noyau mémoire glaciaire', year: 2046, future: true, domain: 'Climat', countries: 'CH · NO', brief: 'Des archives de carottes glaciaires préservent les traces atmosphériques des siècles passés.', impact: 'Ancre les décisions climatiques dans des preuves matérielles du passé.' },
]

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

/** Builds a card caption from text nodes so archive data is never parsed as HTML. */
function cardLabel(data: DiscoveryCard) {
  const el = document.createElement('div')
  el.className = data.future ? 'museum-discovery__label future' : 'museum-discovery__label'
  const meta = document.createElement('div')
  meta.className = 'meta'
  const dot = document.createElement('span')
  dot.className = 'dot'
  const status = document.createElement('span')
  status.textContent = data.future ? 'Scénario prospectif' : 'Historique'
  const year = document.createElement('span')
  year.className = 'year'
  year.textContent = String(data.year)
  meta.append(dot, year, status)
  const title = document.createElement('div')
  title.className = 'title'
  title.textContent = data.title
  el.append(meta, title)
  return el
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

/** Seconds between two cards entering, then between two years lighting up. */
const CARD_STAGGER = 0.35
const CARD_FADE = 0.6
const FIRST_YEAR_DELAY = 0.35
const YEAR_STAGGER = 0.55
const BLUE_ORB = 0x7fdcff

export function mountScene(
  host: HTMLDivElement,
  interactive: boolean,
  options?: { onCardSelect?: (card: DiscoveryCard) => void },
) {
  return mountCursorScene(host, interactive, (requestDraw) => {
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
    const orbHit = new Mesh(
      new SphereGeometry(1.1, 16, 12),
      new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    )
    orbHit.position.copy(orb.position)

    const scene = new Scene()
    scene.background = new Color(fogColor)
    scene.fog = new FogExp2(fogColor, 0.026)
    scene.add(ground, orb, orbHit)

    const raycaster = new Raycaster()
    const pointer = new Vector2(9, 9)
    const tmp = new Vector3()
    const loader = new TextureLoader()
    let camRef: PerspectiveCamera | null = null

    const labels = document.createElement('div')
    labels.className = 'museum-discovery__labels'
    host.append(labels)

    type CardEntry = {
      mesh: Mesh<PlaneGeometry, MeshBasicMaterial>
      edge: LineSegments<EdgesGeometry, LineBasicMaterial>
      el: HTMLDivElement
      yearEl: HTMLElement
      data: DiscoveryCard
      z: number
      x: number
      y: number
      vx: number
      vy: number
      phase: number
      hover: number
      born: number
    }

    let cards: CardEntry[] = []
    let revealed = false
    let paused = false
    let hovered: CardEntry | null = null
    let yearsShown = 0
    let nextYearAt = 0
    let sequenceReadyFired = false
    let finaleStarted = false
    let blueOrb = false

    const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const resume = () => { paused = false }
    window.addEventListener('museum:discovery-resume', resume)

    /** Removes a card from the scene and frees its GPU and DOM resources. */
    function disposeCard(card: CardEntry) {
      scene.remove(card.mesh)
      card.mesh.geometry.dispose()
      card.mesh.material.map?.dispose()
      card.mesh.material.dispose()
      card.edge.geometry.dispose()
      card.edge.material.dispose()
      card.el.remove()
    }

    function showYear(card: CardEntry) {
      card.yearEl.classList.add('is-shown')
    }

    function announceReady() {
      sequenceReadyFired = true
      window.dispatchEvent(new Event('museum:discovery-sequence-ready'))
    }

    const onFinale = () => {
      if (finaleStarted) return
      finaleStarted = true
      paused = true
      hovered = null
      host.style.cursor = ''
      cards.forEach(disposeCard)
      cards = []
      blueOrb = true
      orb.material.color.set(BLUE_ORB)
      orb.scale.setScalar(1)
      orb.position.set(0, orbBaseY, -13)
      orbHit.position.copy(orb.position)
      scene.add(orb, orbHit)
      // A still scene has no loop: draw the blue orb now.
      requestDraw()
    }
    window.addEventListener('museum:discovery-finale', onFinale)

    /** Pins a card's caption under its lower-left corner, in screen pixels. */
    function placeLabel(card: CardEntry, camera: PerspectiveCamera, scale: number) {
      tmp.set(card.mesh.position.x - 1.7, card.mesh.position.y - 1.15 - 0.15, card.z).project(camera)
      const sx = (tmp.x * 0.5 + 0.5) * host.clientWidth
      const sy = (-tmp.y * 0.5 + 0.5) * host.clientHeight
      card.el.style.transform = `translate(${sx}px,${sy}px) scale(${scale})`
    }

    /** The front-most card under `ndc`, if any. */
    function cardAt(ndc: Vector2, camera: PerspectiveCamera) {
      raycaster.setFromCamera(ndc, camera)
      const [hit] = raycaster.intersectObjects(cards.map((c) => c.mesh))
      return cards.find((c) => c.mesh === hit?.object) ?? null
    }

    function spawnCards(seconds: number) {
      revealed = true
      scene.remove(orb)
      scene.remove(orbHit)
      host.style.cursor = ''
      yearsShown = 0
      nextYearAt = 0
      sequenceReadyFired = false
      window.dispatchEvent(new Event('museum:discovery-revealed'))

      cards = CARD_DATA.map((data, index) => {
        const mat = new MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0, fog: false })
        const mesh = new Mesh(new PlaneGeometry(3.4, 2.3), mat)
        const edge = new LineSegments(
          new EdgesGeometry(new PlaneGeometry(3.52, 2.42)),
          new LineBasicMaterial({ color: 0x5bb6d0, transparent: true, opacity: 0.6 }),
        )
        mesh.add(edge)
        mesh.position.set(0, 5.5, -12)
        scene.add(mesh)
        loader.load(data.image, (tex) => {
          // The card may be gone (finale, unmount) before its image arrives.
          if (!mesh.parent) {
            tex.dispose()
            return
          }
          tex.colorSpace = SRGBColorSpace
          mat.map = tex
          mat.color.set(0xffffff)
          mat.needsUpdate = true
        })

        const el = cardLabel(data)
        labels.append(el)
        const yearEl = el.querySelector<HTMLElement>('.year')!

        const z = -(9 + Math.random() * 5)
        return {
          mesh, edge, el, yearEl, data, z,
          x: (Math.random() * 2 - 1) * 0.7,
          y: (Math.random() * 2 - 1) * 0.5,
          vx: (Math.random() - 0.5) * 0.04,
          vy: (Math.random() - 0.5) * 0.03,
          phase: Math.random() * Math.PI * 2,
          hover: 1,
          born: seconds + index * CARD_STAGGER,
        }
      })

      if (stillMotion()) {
        cards.forEach((c, index) => {
          const col = index % 3 - 1
          const row = Math.floor(index / 3) - 1
          c.x = col * 0.55
          c.y = row * 0.45
          c.z = -12
          c.mesh.position.set(col * 4.2, 5.5 + row * 3, -12)
          c.mesh.material.opacity = 0.88
          c.el.style.opacity = '0.88'
          showYear(c)
          if (camRef) placeLabel(c, camRef, 1)
        })
        yearsShown = cards.length
        announceReady()
      }
    }

    /** Lights the next year once every card is in, one at a time. */
    function revealYears(seconds: number) {
      const allAppeared = cards.length > 0 && cards.every((c) => seconds - c.born > CARD_FADE)
      if (!allAppeared || sequenceReadyFired) return
      if (yearsShown < cards.length) {
        if (nextYearAt === 0) nextYearAt = seconds + FIRST_YEAR_DELAY
        if (seconds < nextYearAt) return
        showYear(cards[yearsShown])
        yearsShown++
        nextYearAt = seconds + YEAR_STAGGER
        return
      }
      announceReady()
    }

    /** The orb hovers before the reveal; once blue, it also trembles and beats faster. */
    function floatOrb(seconds: number) {
      const shakeX = blueOrb ? Math.cos(seconds * 23) * 0.025 : 0
      const shakeY = blueOrb ? Math.sin(seconds * 18) * 0.03 : 0
      const beat = blueOrb ? 1.8 : 1.1
      orb.position.set(shakeX, orbBaseY + Math.sin(seconds * 1.4) * 0.35 + shakeY, -13)
      orbHit.position.copy(orb.position)
      orb.scale.setScalar(1.15 + Math.sin(seconds * beat) * 0.15)
    }

    // Keyboard and assistive tech reveal the cards the same way an orb click does.
    const onReveal = () => {
      if (revealed) return
      spawnCards(performance.now() / 1000)
      requestDraw()
    }
    const onSkip = () => {
      if (finaleStarted || sequenceReadyFired) return
      if (!revealed) spawnCards(performance.now() / 1000)
      for (const c of cards) {
        c.born = -1e9
        c.mesh.material.opacity = 0.88
        c.el.style.opacity = '0.88'
        showYear(c)
      }
      yearsShown = cards.length
      announceReady()
      requestDraw()
    }
    if (interactive) {
      window.addEventListener('museum:discovery-reveal', onReveal)
      window.addEventListener('museum:discovery-skip', onSkip)
      window.dispatchEvent(new Event('museum:discovery-scene-ready'))
    }

    return {
      scene,
      view,
      animate(seconds: number, ndc: Vector2, camera: PerspectiveCamera) {
        pointer.copy(ndc)
        camRef = camera

        if (!revealed || blueOrb) {
          floatOrb(seconds)
          // The orb is clickable before the reveal (cards) and once blue (maps).
          raycaster.setFromCamera(pointer, camera)
          const pointing = raycaster.intersectObject(orbHit).length > 0
          host.style.cursor = pointing ? 'pointer' : ''
          return
        }

        const tanH = Math.tan((camera.fov * Math.PI / 180) / 2)
        revealYears(seconds)

        for (const c of cards) {
          const dist = -c.z
          const halfH = tanH * dist
          const halfW = halfH * camera.aspect
          const maxX = Math.max(0, halfW - 1.7 - 0.8)
          const maxY = Math.max(0, halfH - 1.15 - 0.7)
          const hx = halfW > 0 ? maxX / halfW : 0
          const hy = halfH > 0 ? maxY / halfH : 0

          if (!paused && c !== hovered) {
            c.x += c.vx * 0.016
            c.y += c.vy * 0.016
            if (Math.abs(c.x) > hx) { c.x = Math.sign(c.x) * hx; c.vx *= -1 }
            if (Math.abs(c.y) > hy) { c.y = Math.sign(c.y) * hy; c.vy *= -1 }
            if (Math.random() < 0.005) { c.vx = (Math.random() - 0.5) * 0.05; c.vy = (Math.random() - 0.5) * 0.035 }
          }

          const bob = Math.sin(seconds * 0.7 + c.phase) * 0.08
          c.mesh.position.set(c.x * halfW, 5.5 + c.y * halfH + bob, c.z)
          c.mesh.rotation.y = Math.sin(seconds * 0.3 + c.phase) * 0.08
          const target = c === hovered ? 1.06 : 1
          c.hover += (target - c.hover) * 0.15
          c.mesh.scale.setScalar(c.hover)
          c.mesh.material.opacity = Math.min(1, Math.max(0, (seconds - c.born) / CARD_FADE)) * (c === hovered ? 1 : 0.88)

          placeLabel(c, camera, Math.min(1.2, 11 / dist))
          c.el.style.opacity = String(c.mesh.material.opacity)
        }

        hovered = paused ? null : cardAt(pointer, camera)
        host.style.cursor = hovered ? 'pointer' : ''
      },
      onClick(ndc: Vector2, camera: PerspectiveCamera) {
        camRef = camera
        if (!revealed) {
          raycaster.setFromCamera(ndc, camera)
          if (raycaster.intersectObject(orbHit).length > 0) spawnCards(performance.now() / 1000)
          return
        }
        if (blueOrb) {
          raycaster.setFromCamera(ndc, camera)
          if (raycaster.intersectObject(orbHit).length > 0) window.dispatchEvent(new Event('museum:discovery-go-maps'))
          return
        }
        if (paused || finaleStarted) return
        const hitCard = cardAt(ndc, camera)
        if (hitCard) {
          paused = true
          hovered = null
          host.style.cursor = ''
          options?.onCardSelect?.(hitCard.data)
        }
      },
      dispose() {
        window.removeEventListener('museum:discovery-resume', resume)
        window.removeEventListener('museum:discovery-finale', onFinale)
        window.removeEventListener('museum:discovery-reveal', onReveal)
        window.removeEventListener('museum:discovery-skip', onSkip)
        labels.remove()
        ground.geometry.dispose()
        ground.material.dispose()
        texture.dispose()
        orb.geometry.dispose()
        orb.material.dispose()
        orbHit.geometry.dispose()
        orbHit.material.dispose()
        cards.forEach(disposeCard)
        cards = []
      },
    }
  })
}
