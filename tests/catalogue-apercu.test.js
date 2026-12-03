// @vitest-environment jsdom
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { dessinerDomaines, dessinerMonde, dessinerTemps } from '../examples/catalogue/cartes.js'
import { CATEGORIES } from '../src/data/schema.js'
import { expositions } from './fixtures/donnees-apercu.js'

function contexteFactice() {
  const appels = []
  const ctx = new Proxy({}, {
    get(cible, nom) {
      if (nom in cible) return cible[nom]
      if (nom === 'createRadialGradient') return () => ({ addColorStop: () => {} })
      return (...args) => appels.push(nom)
    },
    set(cible, nom, valeur) {
      cible[nom] = valeur
      return true
    },
  })
  return { ctx, appels }
}

function groupesPar(axe) {
  const groupes = new Map()
  for (const exposition of expositions) {
    for (const cle of axe === 'pays' ? exposition.pays : [exposition[axe]]) {
      groupes.set(cle, [...(groupes.get(cle) ?? []), exposition])
    }
  }
  return groupes
}

describe('cartes de l’aperçu', () => {
  test.each([false, true])('placent chaque année sur la frise (compact : %s)', (compact) => {
    const { ctx, appels } = contexteFactice()
    const positions = dessinerTemps(ctx, { largeur: 800, hauteur: 500, groupes: groupesPar('annee'), selection: 2018, compact })
    expect(positions.map(({ cle }) => cle)).toEqual([2018, 2031])
    expect(positions.every(({ x, y }) => x > 0 && x < 800 && y > 0 && y < 500)).toBe(true)
    expect(appels).toContain('stroke')
  })

  test('ne montrent que les pays visibles du globe', () => {
    const { ctx } = contexteFactice()
    const options = { largeur: 900, hauteur: 600, groupes: groupesPar('pays'), selection: 'FR', compact: false }
    const face = dessinerMonde(ctx, { ...options, rotation: -0.12 }).map(({ cle }) => cle)
    const dos = dessinerMonde(ctx, { ...options, rotation: Math.PI, compact: true }).map(({ cle }) => cle)
    expect(face).toEqual(expect.arrayContaining(['FR', 'MR', 'SN']))
    expect(dos).not.toEqual(expect.arrayContaining(['FR', 'MR', 'SN']))
  })

  test.each([false, true])('dessinent une constellation par catégorie (compact : %s)', (compact) => {
    const { ctx } = contexteFactice()
    const positions = dessinerDomaines(ctx, {
      largeur: 900, hauteur: 600, groupes: groupesPar('categorie'), selection: 'espace', categories: Object.keys(CATEGORIES), compact,
    })
    const cles = positions.map(({ cle }) => cle)
    expect(cles[0]).toBe('espace')
    expect([...cles].sort()).toEqual(Object.keys(CATEGORIES).sort())
  })
})

describe('page de l’aperçu', () => {
  let contexte

  beforeEach(async () => {
    vi.resetModules()
    const html = await readFile(resolve('examples/catalogue/index.html'), 'utf8')
    document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)[1]
    contexte = contexteFactice()
    HTMLCanvasElement.prototype.getContext = () => contexte.ctx
    HTMLCanvasElement.prototype.setPointerCapture = () => {}
    vi.stubGlobal('ResizeObserver', class { observe() {} })
    for (const [nom, valeur] of [['clientWidth', 900], ['clientHeight', 600]]) {
      Object.defineProperty(HTMLElement.prototype, nom, { configurable: true, get: () => valeur })
    }
    await import('../examples/catalogue/catalogue.js')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete HTMLElement.prototype.clientWidth
    delete HTMLElement.prototype.clientHeight
  })

  const titre = () => document.querySelector('.fiche h2').textContent
  const resume = () => document.querySelector('.resume').textContent
  const cliquer = (selecteur) => document.querySelector(selecteur).click()

  test('ouvre la frise sur l’année sélectionnée', () => {
    expect(titre()).toBe('2018')
    expect(document.querySelector('.fiche-meta').textContent).toBe('2 expositions · 1 hist. · 1 prosp.')
    expect(document.querySelectorAll('.reperes button:not([hidden])')).toHaveLength(2)
  })

  test('change de fiche active dans la sélection', () => {
    const [, balise] = document.querySelectorAll('.expositions button')
    balise.click()
    expect(resume()).toBe('Résumé balise')
    expect(balise.getAttribute('aria-pressed')).toBe('true')
  })

  test('parcourt les repères avec les boutons et le clavier', () => {
    cliquer('[data-deplacement="1"]')
    expect(titre()).toBe('2031')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(titre()).toBe('2018')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    expect(titre()).toBe('2031')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', ctrlKey: true }))
    expect(titre()).toBe('2031')
  })

  test('fait pivoter le globe et sélectionne un pays', () => {
    cliquer('[data-axe="pays"]')
    expect(document.querySelector('.exploration').dataset.axe).toBe('pays')
    expect(titre()).toBe(new Intl.DisplayNames('fr', { type: 'region' }).of('FR'))
    const canvas = document.querySelector('canvas')
    const pointeur = (type, clientX, button = 0) => {
      const event = new MouseEvent(type, { clientX, button })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      canvas.dispatchEvent(event)
    }
    const avant = contexte.appels.length
    pointeur('pointerdown', 100)
    pointeur('pointermove', 140)
    expect(contexte.appels.length).toBeGreaterThan(avant)
    canvas.dispatchEvent(new Event('lostpointercapture'))
    const apres = contexte.appels.length
    pointeur('pointermove', 180)
    expect(contexte.appels.length).toBe(apres)
    document.querySelector('.index button[data-cle="SN"]').click()
    expect(resume()).toBe('Résumé balise')
  })

  test('signale les catégories sans fiche', () => {
    cliquer('[data-axe="categorie"]')
    const sante = document.querySelector('.reperes button[data-cle="sante"]')
    expect(sante.dataset.vide).toBe('true')
    sante.click()
    expect(document.querySelector('.fiche-meta').textContent).toBe('0 expositions')
    expect(resume()).toBe('Aucune fiche fictive dans cette sélection.')
  })
})
