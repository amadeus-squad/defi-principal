/// <reference types="node" />
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const confirm = vi.fn()

function dialog() {
  return document.querySelector<HTMLDialogElement>('dialog.preview-dialog')!
}

function button(label: string) {
  const match = [...document.querySelectorAll('button')].find(({ textContent }) => textContent?.includes(label))
  if (!match) throw new Error(`No button labelled ${label}`)
  return match
}

function restoredCount() {
  return document.querySelector('.museum-controls [role="status"]')?.textContent
}

beforeEach(async () => {
  vi.resetModules()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('confirm', confirm)
  // jsdom does not implement modal dialogs; mimic the browser's open/close behaviour.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
  const html = await readFile(resolve('examples/interface-texte/index.html'), 'utf8')
  document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)![1]
  await act(() => import('../examples/interface-texte/main'))
})

afterEach(() => {
  confirm.mockReset()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

test('opens on the text-mode exhibition list with a skip link to it', () => {
  const skip = document.querySelector<HTMLAnchorElement>('a.museum-skip')
  const list = document.querySelector('main.exhibition-list')
  expect(skip?.getAttribute('href')).toBe(`#${list?.id}`)
  expect(document.querySelectorAll('.exhibition-list__item')).toHaveLength(6)
  expect(document.querySelector<HTMLInputElement>('input:checked')?.value).toBe('text')
  expect(restoredCount()).toContain('1 / 6')
  expect(dialog().open).toBe(false)
})

test('switches the render mode', async () => {
  await act(() => document.querySelector<HTMLInputElement>('input[value="full"]')?.click())
  expect(document.querySelector<HTMLInputElement>('input:checked')?.value).toBe('full')
  await act(() => document.querySelector<HTMLInputElement>('input[value="light"]')?.click())
  expect(document.querySelector<HTMLInputElement>('input:checked')?.value).toBe('light')
})

test('shows the selected exhibition and restores its memory once', async () => {
  const [first, second] = document.querySelectorAll<HTMLButtonElement>('.exhibition-list__select')

  await act(() => first.click())
  expect(dialog().open).toBe(true)
  expect(dialog().querySelector('h2')?.textContent).toBe('Atelier de l’eau')
  expect(button('Souvenir restauré').getAttribute('aria-pressed')).toBe('true')
  await act(() => dialog().close())
  expect(dialog().open).toBe(false)
  expect(dialog().querySelector('h2')?.textContent).toBe('')

  await act(() => second.click())
  expect(dialog().querySelector('h2')?.textContent).toBe('Classe mobile')
  const restore = button('Restaurer le souvenir')
  expect(restore.getAttribute('aria-pressed')).toBe('false')
  await act(() => restore.click())
  expect(restore.textContent).toBe('Souvenir restauré')
  expect(restore.getAttribute('aria-pressed')).toBe('true')
  expect(restoredCount()).toContain('2 / 6')
  await act(() => restore.click())
  expect(restoredCount()).toContain('2 / 6')
})

test('resets the progress only after confirmation', async () => {
  confirm.mockReturnValueOnce(false)
  await act(() => button('Effacer les souvenirs').click())
  expect(confirm).toHaveBeenCalledWith('Effacer tous les souvenirs restaurés ?')
  expect(restoredCount()).toContain('1 / 6')

  confirm.mockReturnValueOnce(true)
  await act(() => button('Effacer les souvenirs').click())
  expect(restoredCount()).toContain('0 / 6')
})

test('returns to 2026 and back to the exhibitions', async () => {
  await act(() => button('Revenir en 2026').click())
  const ending = document.querySelector('main.preview-ending')
  expect(ending?.querySelector('h1')?.textContent).toBe('Retour en 2026')
  expect(ending?.id).toBe(document.querySelector('a.museum-skip')?.getAttribute('href')?.slice(1))
  expect(document.querySelector('.exhibition-list')).toBeNull()
  expect(() => button('Revenir en 2026')).toThrow()

  await act(() => button('Retour aux expositions').click())
  expect(document.querySelector('.preview-ending')).toBeNull()
  expect(document.querySelectorAll('.exhibition-list__item')).toHaveLength(6)
  expect(button('Revenir en 2026')).toBeTruthy()
})
