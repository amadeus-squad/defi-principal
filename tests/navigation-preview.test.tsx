/// <reference types="node" />
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

function button(label: string) {
  const match = [...document.querySelectorAll('button')].find(({ textContent }) => textContent?.includes(label))
  if (!match) throw new Error(`No button labelled ${label}`)
  return match
}

function heading() {
  return document.querySelector('h1')?.textContent
}

async function visit(hash: string) {
  await act(() => {
    window.location.hash = hash
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
}

beforeEach(async () => {
  vi.resetModules()
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true }
  HTMLDialogElement.prototype.close = function close() { this.open = false }
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  window.history.replaceState(null, '', '/')
  const html = await readFile(resolve('src/navigation/preview.html'), 'utf8')
  document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)![1]
  await act(() => import('../src/navigation/preview'))
})

afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  vi.unstubAllGlobals()
})

test('the preview walks from the gate through 2046 to an archive room and back', async () => {
  // The website root is the landing page, so the preview opens straight on the portal.
  expect(window.location.hash).toBe('#/portail')
  expect(heading()).toBe('Où suis-je ?')
  expect(document.querySelector('figcaption')?.textContent).toContain('Cosette')
  await act(() => button('Explorer').click())
  await act(() => vi.runAllTimers())
  expect(window.location.hash).toBe('#/discovery')
  expect(heading()).toBe('2046')

  await act(() => button('Accéder aux archives').click())
  expect(window.location.hash).toBe('#/carte/annee')
  expect(heading()).toBe('Chronologie')

  await act(() => button('2016').click())
  await act(() => button('Entrer dans la salle 2016').click())
  expect(window.location.hash).toBe('#/salle/annee/2016')
  // The sphere room keeps its name for screen readers and a labelled way back.
  expect(heading()).toBe('2016')
  expect(document.activeElement?.tagName).toBe('H1')
  expect(document.querySelector('.museum-room__fallback')?.textContent).toContain('AlphaGo')
  expect(document.querySelector('.museum-room__fallback')?.textContent).not.toContain('Original iPhone')

  await act(() => button('Retour à la carte').click())
  expect(window.location.hash).toBe('#/carte/annee')
  expect(heading()).toBe('Chronologie')
})

test('opening the selected archive shows its book and closing returns focus to the room', async () => {
  await visit('#/salle/annee/2016')
  const opener = button('AlphaGo')
  opener.focus()
  await act(() => opener.click())

  const book = document.querySelector<HTMLDialogElement>('dialog[open]')!
  expect(book.dataset.mode).toBe('book')
  expect(book.querySelector('h2')?.textContent).toBe('AlphaGo')
  expect(document.activeElement).toBe(book.querySelector('h2'))
  const detail = book.querySelector<HTMLImageElement>('.archive-plate--detail img')!
  expect(detail.getAttribute('src')).toBe('/images/inventions/AlphaGo-2.png')
  await act(() => detail.dispatchEvent(new Event('error')))
  expect(book.querySelector('.archive-plate--detail [role="img"]')).not.toBeNull()
  await act(() => button('Suivant').click())
  expect(book.textContent).toContain('Chapitre 02 / 04')
  await act(() => button('Restaurer le souvenir').click())
  expect(book.textContent).toContain('Souvenir restauré')
  await act(() => button('Fermer le livre').click())
  expect(document.querySelector('dialog')).toBeNull()
  expect(document.activeElement).toBe(opener)

  await act(() => opener.click())
  expect(document.querySelector('dialog')?.textContent).toContain('Souvenir restauré')
  await act(() => window.document.querySelector('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true })))
  expect(document.querySelector('dialog')).toBeNull()
})

test('country rooms are named in French', async () => {
  await visit('#/carte/pays')
  await act(() => button('France').click())
  await act(() => button('Entrer dans la salle France').click())
  expect(window.location.hash).toBe('#/salle/pays/FR')
  expect(heading()).toBe('France')
})

test('unknown filters, empty rooms and stray paths are redirected', async () => {
  await visit('#/carte/inconnu')
  expect(window.location.hash).toBe('#/carte/annee')

  await visit('#/salle/inconnu/2012')
  expect(window.location.hash).toBe('#/carte/annee')

  await visit('#/salle/categorie/inconnu')
  expect(window.location.hash).toBe('#/carte/categorie')
  expect(heading()).toBe('Constellations thématiques')

  await visit('#/nulle-part')
  expect(window.location.hash).toBe('#/portail')
  expect(heading()).toBe('Où suis-je ?')
})

test('Cosette accompanies the archive visit through the return to 2026', async () => {
  await visit('#/discovery')
  expect(document.querySelector('figcaption')?.textContent).toContain('« Accéder aux archives »')
  await visit('#/carte/annee')
  expect(document.querySelector('figcaption')?.textContent).toContain('« Entrer dans la salle »')
  await visit('#/salle/annee/2016')
  expect(document.querySelector('figcaption')?.textContent).toContain('« Restaurer le souvenir »')
  await act(() => button('AlphaGo').click())
  await act(() => button('Restaurer le souvenir').click())
  await act(() => button('Fermer le livre').click())
  expect(document.querySelector('figcaption')?.textContent).toContain('« Terminer la visite »')
  const finish = document.querySelector<HTMLAnchorElement>('a[href="#/fin"]')!
  await act(() => finish.click())
  expect(heading()).toBe('Retour vers 2026')
  await act(() => button('Arriver en 2026').click())
  expect(heading()).toBe('Bienvenue en 2026')
  expect(document.querySelector('figcaption')?.textContent).toContain('À bientôt')
})

test('Cosette is present on the timeline and after entering the 2012 room', async () => {
  await visit('#/carte/annee')
  expect(heading()).toBe('Chronologie')
  expect(document.querySelector('.journey-cosette[data-stage="map"]')?.textContent).toContain('Cosette')

  const year = document.querySelector<HTMLButtonElement>('button[data-value="2012"]')!
  await act(() => year.click())
  await act(() => button('Entrer dans la salle 2012').click())
  expect(window.location.hash).toBe('#/salle/annee/2012')
  expect(heading()).toBe('2012')
  expect(document.querySelector('.journey-cosette[data-stage="room"]')?.textContent).toContain('« Restaurer le souvenir »')
})
