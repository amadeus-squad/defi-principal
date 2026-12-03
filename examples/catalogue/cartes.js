const ORANGE = '#ff7849'
const BLEU = '#79c3d7'
const IVOIRE = '#ece4d6'
const TAU = Math.PI * 2
const RAD = Math.PI / 180

function hasard(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const alea = hasard(2046)
const pointsGlobe = Array.from({ length: 2400 }, () => ({
  lat: Math.asin(alea() * 2 - 1),
  lon: alea() * TAU,
  opacite: alea(),
}))
const pointsNuage = Array.from({ length: 340 }, () => ({
  angle: alea() * TAU,
  rayon: alea() ** 1.4,
  opacite: alea(),
}))

function point(ctx, x, y, rayon, couleur, opacite = 1) {
  ctx.globalAlpha = opacite
  ctx.beginPath()
  ctx.arc(x, y, rayon, 0, TAU)
  ctx.fillStyle = couleur
  ctx.fill()
  ctx.globalAlpha = 1
}

function ellipse(ctx, x, y, rx, ry, couleur, rotation = 0, tirets = []) {
  ctx.beginPath()
  ctx.setLineDash(tirets)
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU)
  ctx.strokeStyle = couleur
  ctx.stroke()
  ctx.setLineDash([])
}

function segment(ctx, ax, ay, bx, by, couleur) {
  ctx.beginPath()
  ctx.moveTo(ax, ay)
  ctx.lineTo(bx, by)
  ctx.strokeStyle = couleur
  ctx.stroke()
}

function halo(ctx, x, y, rayon) {
  const lumiere = ctx.createRadialGradient(x, y, 1, x, y, rayon * 2.6)
  lumiere.addColorStop(0, '#ff78494d')
  lumiere.addColorStop(1, '#ff784900')
  point(ctx, x, y, rayon * 2.6, lumiere)
  ellipse(ctx, x, y, rayon, rayon, '#ff784985')
}

export function dessinerTemps(ctx, { largeur, hauteur, groupes, selection, compact }) {
  const milieu = largeur / 2
  const horizon = hauteur * (compact ? 0.49 : 0.44)
  const marge = compact ? 28 : largeur * 0.1
  const demiLargeur = milieu - marge
  const oscillation = Math.min(hauteur * 0.13, 75)
  const rayon = Math.min(largeur * 0.31, hauteur * 0.44)
  const xAnnee = (annee) => marge + (annee - 2006) / 40 * (largeur - 2 * marge)
  const yCourbe = (x) => horizon + oscillation * Math.sin((x - milieu) / demiLargeur * Math.PI)
  ellipse(ctx, milieu, horizon, rayon, rayon, '#f5d7b61d')
  ellipse(ctx, milieu, horizon, rayon * 0.68, rayon * 0.68, '#f5d7b61e')
  ellipse(ctx, milieu, horizon, largeur * 0.52, hauteur * 0.2, '#f5d7b620')
  segment(ctx, milieu, hauteur * 0.13, milieu, hauteur * 0.88, '#f5d7b656')
  point(ctx, milieu, horizon, 2.5, IVOIRE)
  ctx.font = '10px monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = IVOIRE
  ctx.fillText('2026 · PRÉSENT', milieu, hauteur * 0.13 - 10)

  for (const [debut, fin, couleur, tirets] of [[marge, milieu, ORANGE, []], [milieu, largeur - marge, BLEU, [4, 7]]]) {
    ctx.beginPath()
    ctx.moveTo(debut, yCourbe(debut))
    for (let x = debut + 1; x <= fin; x += 1) ctx.lineTo(x, yCourbe(x))
    ctx.strokeStyle = couleur
    ctx.globalAlpha = 0.75
    ctx.setLineDash(tirets)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }

  for (let annee = 2006; annee <= 2046; annee += 1) {
    const x = xAnnee(annee)
    const estFiche = groupes.has(annee)
    const bas = hauteur * 0.93
    segment(ctx, x, bas, x, bas - (estFiche ? 11 : 4), estFiche ? '#f5d7b68b' : '#f5d7b63a')
  }

  return [...groupes.keys()].map((annee) => {
    const x = xAnnee(annee)
    const y = yCourbe(x)
    if (annee === selection) halo(ctx, x, y, compact ? 15 : 22)
    return { cle: annee, x, y, dessous: annee === 2026 }
  })
}

const COORDONNEES = { FR: [46.5, 2.5], MR: [20.2, -10.2], SN: [14.5, -14.5] }

export function dessinerMonde(ctx, { largeur, hauteur, groupes, selection, rotation, compact }) {
  const cx = largeur * 0.52
  const cy = hauteur * 0.52
  const r = Math.min(largeur * (compact ? 0.36 : 0.33), hauteur * 0.37)
  const inclinaison = 24 * RAD
  const projection = (lat, lon) => {
    const phi = lon - rotation
    const x = Math.cos(lat) * Math.sin(phi)
    const y = Math.sin(lat) * Math.cos(inclinaison) - Math.cos(lat) * Math.cos(phi) * Math.sin(inclinaison)
    const profondeur = Math.sin(lat) * Math.sin(inclinaison) + Math.cos(lat) * Math.cos(phi) * Math.cos(inclinaison)
    return { x: cx + x * r, y: cy - y * r, profondeur }
  }

  ellipse(ctx, cx, cy, r, r, '#f5d7b63b')
  ellipse(ctx, cx, cy, r * 0.52, r, '#f5d7b625', -0.19)
  ellipse(ctx, cx, cy, r, r * 0.38, '#f5d7b625', 0.14)
  ellipse(ctx, cx, cy, r * 1.35, r * 0.39, '#79c3d780', -0.39, [3, 6])
  ellipse(ctx, cx, cy, r * 1.14, r * 0.51, '#f5d7b630', 0.32)

  for (const grain of pointsGlobe) {
    const p = projection(grain.lat, grain.lon)
    const opacite = grain.opacite * (p.profondeur > 0 ? 0.53 : 0.11)
    point(ctx, p.x, p.y, 0.4 + grain.opacite * 0.62, IVOIRE, opacite)
  }

  const reperes = [...groupes.keys()].flatMap((code, index) => {
    const coordonnees = COORDONNEES[code]
    if (!coordonnees) return []
    const [lat, lon] = coordonnees
    const position = projection(lat * RAD, lon * RAD)
    if (position.profondeur < -0.08) return []
    const x = position.x + (index % 2 ? -0.65 : 0.34) * r
    const y = position.y + (index % 2 ? -0.16 : 0.2) * r
    const actif = code === selection
    if (actif) halo(ctx, position.x, position.y, 13)
    segment(ctx, position.x, position.y, x, y, actif ? ORANGE : '#f5d7b67a')
    point(ctx, position.x, position.y, actif ? 3 : 2, actif ? ORANGE : IVOIRE)
    return [{ cle: code, x, y }]
  })
  return reperes
}

export function dessinerDomaines(ctx, { largeur, hauteur, groupes, selection, categories, compact }) {
  const centre = { x: largeur * 0.47, y: hauteur * 0.51 }
  const rx = Math.min(largeur * 0.34, hauteur * 0.48)
  const ry = hauteur * 0.32
  const rayon = Math.min(rx, ry) * 0.42
  ellipse(ctx, centre.x, centre.y, rx, ry, '#f5d7b62c', -0.08)
  ellipse(ctx, centre.x, centre.y, rx * 0.79, ry * 0.82, '#f5d7b61e', -0.24)
  const autres = categories.filter((cle) => cle !== selection)
  const noeuds = autres.map((cle, index) => {
    const angle = index / autres.length * TAU - Math.PI / 2
    return { cle, x: centre.x + Math.cos(angle) * rx, y: centre.y + Math.sin(angle) * ry }
  })
  noeuds.unshift({ cle: selection, ...centre })

  for (const noeud of noeuds) {
    const actif = noeud.cle === selection
    const peuple = groupes.has(noeud.cle)
    const taille = actif ? rayon * 1.7 : rayon
    if (!actif) segment(ctx, centre.x, centre.y, noeud.x, noeud.y, peuple ? '#ff784961' : '#f5d7b62c')
    for (const grain of pointsNuage) {
      const x = noeud.x + Math.cos(grain.angle) * grain.rayon * taille
      const y = noeud.y + Math.sin(grain.angle) * grain.rayon * taille * 0.85
      point(ctx, x, y, 0.38 + grain.opacite * 0.59, actif ? ORANGE : IVOIRE, grain.opacite * (peuple ? 0.53 : 0.24))
    }
    if (actif) {
      halo(ctx, noeud.x, noeud.y, compact ? 10 : 14)
      const fiches = groupes.get(selection) ?? []
      fiches.forEach((fiche, index) => {
        const angle = 0.85 + index / Math.max(fiches.length, 2) * TAU
        const x = noeud.x + Math.cos(angle) * taille * 0.72
        const y = noeud.y + Math.sin(angle) * taille * 0.72
        const couleur = fiche.type === 'prospectif' ? BLEU : IVOIRE
        segment(ctx, noeud.x, noeud.y, x, y, couleur)
        point(ctx, x, y, 2.4, couleur)
      })
    }
  }
  return noeuds
}
