import { categories, expositions } from 'virtual:donnees-apercu-catalogue'
import { filtrerExpositions, grouperExpositions } from '../../src/data/selecteurs.js'
import { dessinerDomaines, dessinerMonde, dessinerTemps } from './cartes.js'

const exploration = document.querySelector('.exploration')
const carte = exploration.querySelector('.carte')
const canvas = carte.querySelector('canvas')
const contexte = canvas.getContext('2d')
const reperes = carte.querySelector('.reperes')
const onglets = [...document.querySelectorAll('.onglets button')]
const index = document.querySelector('.index')
const fiche = exploration.querySelector('.fiche')
const ficheMeta = fiche.querySelector('.fiche-meta')
const titre = fiche.querySelector('h2')
const liste = fiche.querySelector('.expositions')
const resume = fiche.querySelector('.resume')
const aide = document.querySelector('.aide')
const nomsPays = new Intl.DisplayNames('fr', { type: 'region' })

const axes = {
  annee: { dessin: dessinerTemps, aide: 'Sélectionner une année sur la frise' },
  pays: { dessin: dessinerMonde, aide: 'Faire pivoter le globe ou sélectionner un pays' },
  categorie: { dessin: dessinerDomaines, aide: 'Sélectionner une constellation' },
}
for (const [axe, config] of Object.entries(axes)) {
  config.groupes = grouperExpositions(expositions, axe)
  config.cles = axe === 'categorie' ? Object.keys(categories) : [...config.groupes.keys()]
}

const selections = { annee: 2018, pays: 'FR', categorie: 'societe-education' }
const boutonsCarte = new Map()
let axe = 'annee'
let actif
let rotation = -0.12
let glissement

function libelle(cle) {
  if (axe === 'categorie') return categories[cle]
  if (axe === 'pays') return nomsPays.of(cle)
  return String(cle)
}

function boutonRepere(cle, estSurLaCarte) {
  const config = axes[axe]
  const groupe = config.groupes.get(cle) ?? []
  const bouton = document.createElement('button')
  bouton.type = 'button'
  bouton.className = estSurLaCarte ? 'repere' : ''
  bouton.textContent = libelle(cle)
  bouton.dataset.cle = String(cle)
  bouton.dataset.vide = String(groupe.length === 0)
  bouton.dataset.prospectif = String(groupe.length > 0 && groupe.every(({ type }) => type === 'prospectif'))
  bouton.addEventListener('click', () => choisir(cle))
  return bouton
}

function afficherCarte() {
  const largeur = carte.clientWidth
  const hauteur = carte.clientHeight
  if (!contexte || !largeur || !hauteur) return

  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const pixelsX = Math.round(largeur * ratio)
  const pixelsY = Math.round(hauteur * ratio)
  if (canvas.width !== pixelsX || canvas.height !== pixelsY) {
    canvas.width = pixelsX
    canvas.height = pixelsY
  }
  contexte.setTransform(ratio, 0, 0, ratio, 0, 0)
  contexte.clearRect(0, 0, largeur, hauteur)

  const config = axes[axe]
  const positions = config.dessin(contexte, {
    largeur,
    hauteur,
    groupes: config.groupes,
    selection: selections[axe],
    categories: axes.categorie.cles,
    rotation,
    compact: window.innerWidth <= 760,
  })
  for (const bouton of boutonsCarte.values()) bouton.hidden = true
  for (const { cle, x, y, dessous } of positions) {
    const bouton = boutonsCarte.get(cle)
    bouton.hidden = false
    bouton.style.left = `${x}px`
    bouton.style.top = `${y}px`
    bouton.dataset.dessous = String(Boolean(dessous))
    bouton.dataset.gauche = String(x > largeur * 0.76 && axe !== 'annee')
  }
}

function afficherFiche(groupe) {
  const selection = selections[axe]
  const historiques = groupe.filter(({ type }) => type === 'historique').length
  const prospectives = groupe.length - historiques
  const nombre = groupe.length === 1 ? '1 exposition' : `${groupe.length} expositions`
  ficheMeta.textContent = nombre + (groupe.length ? ` · ${historiques} hist. · ${prospectives} prosp.` : '')
  titre.textContent = libelle(selection)
  resume.textContent = actif?.resume ?? 'Aucune fiche fictive dans cette sélection.'
  const boutons = groupe.map((exposition) => {
    const ligne = document.createElement('li')
    const bouton = document.createElement('button')
    const prospectif = exposition.type === 'prospectif'
    bouton.type = 'button'
    bouton.dataset.prospectif = String(prospectif)
    bouton.textContent = `${prospectif ? '○' : '●'} ${exposition.titre} · ${exposition.annee}`
    bouton.setAttribute('aria-pressed', String(exposition === actif))
    bouton.addEventListener('click', () => {
      actif = exposition
      resume.textContent = exposition.resume
      for (const autre of liste.querySelectorAll('button')) {
        autre.setAttribute('aria-pressed', String(autre === bouton))
      }
    })
    ligne.append(bouton)
    return ligne
  })
  liste.replaceChildren(...boutons)
}

function choisir(cle) {
  selections[axe] = cle
  const groupe = filtrerExpositions(expositions, { [axe]: cle })
  actif = groupe[0]
  for (const bouton of [...boutonsCarte.values(), ...index.querySelectorAll('button')]) {
    bouton.setAttribute('aria-pressed', String(bouton.dataset.cle === String(cle)))
  }
  if (axe === 'pays') rotation = -0.12
  afficherFiche(groupe)
  afficherCarte()
}

function changerAxe(nouvelAxe) {
  axe = nouvelAxe
  exploration.dataset.axe = axe
  aide.textContent = axes[axe].aide
  for (const bouton of onglets) {
    bouton.setAttribute('aria-pressed', String(bouton.dataset.axe === axe))
  }
  const cles = axes[axe].cles
  boutonsCarte.clear()
  for (const cle of cles) boutonsCarte.set(cle, boutonRepere(cle, true))
  reperes.replaceChildren(...boutonsCarte.values())
  index.replaceChildren(...cles.map((cle) => boutonRepere(cle, false)))
  choisir(selections[axe])
}

function deplacer(direction) {
  const cles = axes[axe].cles
  const courant = cles.indexOf(selections[axe])
  choisir(cles[(courant + direction + cles.length) % cles.length])
}

for (const onglet of onglets) {
  onglet.addEventListener('click', () => changerAxe(onglet.dataset.axe))
}
for (const commande of document.querySelectorAll('[data-deplacement]')) {
  commande.addEventListener('click', () => deplacer(Number(commande.dataset.deplacement)))
}
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target?.closest?.('.onglets')) return
  if (event.key === 'ArrowLeft') deplacer(-1)
  if (event.key === 'ArrowRight') deplacer(1)
})

canvas.addEventListener('pointerdown', (event) => {
  if (axe !== 'pays' || event.button !== 0) return
  glissement = { id: event.pointerId, x: event.clientX }
  canvas.setPointerCapture(event.pointerId)
})
canvas.addEventListener('pointermove', (event) => {
  if (glissement?.id !== event.pointerId) return
  rotation -= (event.clientX - glissement.x) * 0.009
  glissement.x = event.clientX
  afficherCarte()
})
canvas.addEventListener('lostpointercapture', () => {
  glissement = undefined
})

new ResizeObserver(afficherCarte).observe(carte)
changerAxe(axe)
