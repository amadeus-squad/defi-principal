/// <reference types="node" />
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

function dialog() {
  return document.querySelector<HTMLDialogElement>('dialog.archive-detail')
}

function button(label: string) {
  const match = [...document.querySelectorAll('button')].find(({ textContent }) => textContent?.includes(label))
  if (!match) throw new Error(`No button labelled ${label}`)
  return match
}

function progress() {
  return document.querySelector('.folio-preview__header p:nth-child(2)')?.textContent
}

beforeEach(async () => {
  vi.resetModules()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  window.sessionStorage.clear()
  // JSDOM exposes the dialog element without its modal methods.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true }
  HTMLDialogElement.prototype.close = function close() { this.open = false }
  const html = await readFile(resolve('examples/fiches-livres-fin/index.html'), 'utf8')
  document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)![1]
  await act(() => import('../examples/fiches-livres-fin/main'))
})

afterEach(() => {
  document.body.innerHTML = ''
  window.sessionStorage.clear()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  vi.unstubAllGlobals()
})

test('opens in the archive room with the illustrated exhibition and the other five', () => {
  expect(progress()).toBe('Fiches fictives · 0 / 6 souvenirs')
  const object = document.querySelector('.folio-preview__object button')
  expect(object?.textContent).toBe('2012 · Atelier de l’eau ↗')
  expect(object?.querySelector('img')?.getAttribute('src')).toMatch(/atelier-eau\.webp$/)
  expect(object?.querySelector('img')?.getAttribute('alt')).toBe('Colonne de filtration en verre et sable sur un support en laiton')

  const items = document.querySelectorAll<HTMLLIElement>('.folio-preview__selection li')
  expect([...items].map(({ dataset }) => dataset.kind)).toEqual([
    'historical', 'historical', 'historical', 'historical', 'prospective',
  ])
  expect(items[4].textContent).toBe('Navette côtière autonome2040 · Scénario prospectif')
  expect(document.querySelector('.restored-memories')?.textContent).toContain('Aucun souvenir restauré pour le moment.')
  expect(dialog()).toBeNull()
})

test('reads the illustrated book, restores its memory and follows a related exhibition', async () => {
  await act(() => document.querySelector<HTMLButtonElement>('.folio-preview__object button')?.click())
  expect(dialog()?.open).toBe(true)
  expect(dialog()?.dataset.mode).toBe('card')
  expect(dialog()?.querySelector('h2')?.textContent).toBe('Atelier de l’eau')
  expect(dialog()?.querySelector('.archive-meta')?.textContent).toBe('France, Belgique · Environnement et alimentation')
  expect(dialog()?.textContent).toContain('Un atelier de quartier rend visibles les étapes de la filtration')

  await act(() => button('Ouvrir le livre').click())
  expect(dialog()?.dataset.mode).toBe('book')
  expect(dialog()?.querySelector('.archive-page__text')?.textContent).toMatch(/^L’eau circule/)
  expect(dialog()?.querySelector('figcaption')?.textContent).toBe('Illustration générée par IA · Visuel de démonstration')
  expect([...document.querySelectorAll('.archive-related__link')].map(({ textContent }) => textContent)).toEqual([
    'Classe mobile→',
    'Navette côtière autonomeScénario prospectif→',
  ])

  await act(() => button('Restaurer le souvenir').click())
  expect(progress()).toBe('Fiches fictives · 1 / 6 souvenirs')
  expect(dialog()?.querySelector('.archive-fragment')?.textContent).toMatch(/^Une goutte se détache du filtre/)
  expect(document.querySelector('.restored-memories li')?.textContent).toContain('Atelier de l’eau')

  await act(() => button('Navette côtière autonome').click())
  expect(dialog()?.dataset.mode).toBe('card')
  expect(dialog()?.querySelector('h2')?.textContent).toBe('Navette côtière autonome')
  expect(dialog()?.querySelector('.archive-memory-status')?.textContent).toBe('Souvenir à restaurer')

  await act(() => button('Fermer la fiche').click())
  expect(dialog()).toBeNull()
})

test('opens an exhibition from the list and closes it with Escape', async () => {
  await act(() => button('Classe mobile').click())
  expect(dialog()?.querySelector('h2')?.textContent).toBe('Classe mobile')

  const cancel = new Event('cancel', { cancelable: true })
  await act(() => dialog()?.dispatchEvent(cancel))
  expect(cancel.defaultPrevented).toBe(true)
  expect(dialog()).toBeNull()
})

test('returns to 2026 and presents the team', async () => {
  await act(() => button('Revenir en 2026').click())
  expect(document.querySelector('.folio-preview__room')).toBeNull()
  expect(document.querySelector('.museum-ending h1')?.textContent).toBe('Retour vers 2026')
  expect(document.querySelector('.museum-ending')?.getAttribute('data-mode')).toBe('full')
  expect(() => button('Revenir en 2026')).toThrow()

  await act(() => button('Arriver en 2026').click())
  expect(document.querySelector('.museum-ending h1')?.textContent).toBe('Bienvenue en 2026')
  expect([...document.querySelectorAll('.museum-ending__team li')].map(({ textContent }) => textContent)).toEqual([
    'CamilleÉdition',
    'NoaInterface et accessibilité',
    'SachaDéveloppement',
  ])
})
