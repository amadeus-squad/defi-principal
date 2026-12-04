import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Landing from '../src/pages/Landing'

let root: Root
let host: HTMLDivElement
let mediaMatches: Set<string>

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  mediaMatches = new Set()
  // jsdom implements neither matchMedia nor a 2D canvas context.
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: mediaMatches.has(query) }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function render(onEnter?: string) {
  await act(() => root.render(<Landing onEnter={onEnter} />))
}

async function unmount() {
  await act(() => root.unmount())
}

function milestone(year: number) {
  const button = host.querySelector<HTMLButtonElement>(`button[aria-label^="Année ${year}"]`)
  expect(button, String(year)).not.toBeNull()
  return button as HTMLButtonElement
}

function panel() {
  return host.querySelector('[aria-live="polite"]') as HTMLElement
}

test('renders the archive with 2012 selected and the CTA pointing to the gate', async () => {
  await render()

  expect(host.querySelector('h1')?.textContent).toBe('Un avenir possible, déplié sur quarante ans.')
  expect(host.querySelectorAll('.rule button')).toHaveLength(6)
  expect(milestone(2012).getAttribute('aria-pressed')).toBe('true')
  expect(panel().querySelector('h3')?.textContent).toBe('CRISPR-Cas9')
  expect(panel().textContent).toContain('Documenté')
  const cta = [...host.querySelectorAll('a')].find((link) => link.textContent === 'Plonger dans le musée')
  expect(cta?.getAttribute('href')).toBe('/src/navigation/preview.html#/')
  await unmount()
})

test('points the CTA to the given entry', async () => {
  await render('/salle')

  const cta = [...host.querySelectorAll('a')].find((link) => link.textContent === 'Plonger dans le musée')
  expect(cta?.getAttribute('href')).toBe('/salle')
  await unmount()
})

test('announces the selected milestone and marks prospective years', async () => {
  await render()

  await act(() => milestone(2034).click())
  expect(milestone(2034).getAttribute('aria-pressed')).toBe('true')
  expect(milestone(2012).getAttribute('aria-pressed')).toBe('false')
  expect(panel().classList.contains('p')).toBe(true)
  expect(panel().querySelector('.yr')?.textContent).toBe('2034')
  expect(panel().querySelector('h3')?.textContent).toBe('Prospectif · restauré')
  expect(panel().textContent).toContain('Prospectif')

  await act(() => milestone(2006).click())
  expect(panel().classList.contains('p')).toBe(false)
  expect(panel().querySelector('h3')?.textContent).toBe('Cellules souches induites')
  expect(panel().textContent).toContain('Documenté')
  await unmount()
})

test('scrolls smoothly and restores the document styles on unmount', async () => {
  document.documentElement.style.scrollBehavior = 'auto'
  document.body.style.margin = '8px'
  document.body.style.background = 'white'
  await render()

  expect(document.documentElement.style.scrollBehavior).toBe('smooth')
  expect(document.body.style.margin).toBe('0px')
  expect(document.body.style.background).toContain('rgb(13, 11, 9)')

  await unmount()
  expect(document.documentElement.style.scrollBehavior).toBe('auto')
  expect(document.body.style.margin).toBe('8px')
  expect(document.body.style.background).toBe('white')
  document.documentElement.style.scrollBehavior = ''
  document.body.style.margin = ''
  document.body.style.background = ''
})

test('keeps instant scrolling when the visitor prefers reduced motion', async () => {
  mediaMatches.add('(prefers-reduced-motion: reduce)')
  await render()

  expect(document.documentElement.style.scrollBehavior).toBe('auto')
  await unmount()
  expect(document.documentElement.style.scrollBehavior).toBe('')
})
