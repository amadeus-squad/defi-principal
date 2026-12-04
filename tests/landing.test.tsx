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

test('renders the archive with 2016 selected and keeps the portal and DocAgent links', async () => {
  await render()

  expect(host.querySelector('h1')?.textContent).toBe('Un avenir possible, déplié sur quarante ans.')
  expect(host.querySelectorAll('.rule button')).toHaveLength(6)
  expect(milestone(2016).getAttribute('aria-pressed')).toBe('true')
  expect([...panel().querySelectorAll('h3')].map((heading) => heading.textContent)).toContain('AlphaGo')
  expect(panel().textContent).toContain('Documenté')
  const cta = [...host.querySelectorAll('a')].find((link) => link.textContent === 'Plonger dans le musée')
  expect(cta?.getAttribute('href')).toBe('/src/navigation/preview.html#/portail')
  const docAgent = [...host.querySelectorAll('a')].find((link) => link.textContent === 'DocAgent')
  expect(docAgent?.getAttribute('href')).toBe('https://doc-agent-chi.vercel.app/')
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
  expect(milestone(2016).getAttribute('aria-pressed')).toBe('false')
  expect(panel().classList.contains('p')).toBe(true)
  expect(panel().querySelector('.yr')?.textContent).toBe('2034')
  expect(panel().querySelector('h3')?.textContent).toBe('Solid-State Atmospheric Water Harvesters')
  expect(panel().textContent).toContain('Prospectif')

  await act(() => milestone(2007).click())
  expect(panel().classList.contains('p')).toBe(false)
  expect(panel().querySelector('h3')?.textContent).toBe('Original iPhone')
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

function stubCanvas(width: number) {
  const context = { fillStyle: '', fillRect: vi.fn() }
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(context as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width, height: width / 2.75 }) as DOMRect)
  return context
}

test('paints the hero particles at the device pixel ratio and repaints on resize', async () => {
  vi.stubGlobal('devicePixelRatio', 2)
  const context = stubCanvas(1100)
  await render()

  const canvas = host.querySelector('canvas') as HTMLCanvasElement
  expect(canvas.width).toBe(2200)
  expect(canvas.height).toBe(800)
  expect(context.fillRect).toHaveBeenCalledTimes(2600)
  for (const [x, , size] of context.fillRect.mock.calls) {
    expect(x).toBeGreaterThanOrEqual(120)
    expect([2, 4]).toContain(size)
  }

  vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(() => ({ width: 550, height: 200 }) as DOMRect)
  await act(() => { dispatchEvent(new Event('resize')) })
  expect(canvas.width).toBe(1100)
  expect(context.fillRect).toHaveBeenCalledTimes(5200)

  await unmount()
  dispatchEvent(new Event('resize'))
  expect(context.fillRect).toHaveBeenCalledTimes(5200)
})

test('uses all three particle colours for the past and future traces', async () => {
  const context = stubCanvas(1100)
  const styles: string[] = []
  context.fillRect.mockImplementation(() => { styles.push(context.fillStyle) })
  await render()

  expect(styles).toContain('rgba(233,226,212,.7)')
  expect(styles).toContain('rgba(232,83,42,.45)')
  expect(styles.some((style) => /^rgba\(108,195,213,0\.\d+\)$/.test(style))).toBe(true)
  await unmount()
})

test('skips the painting when the canvas has no 2D context', async () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: 1100, height: 400 }) as DOMRect)
  await render()

  const canvas = host.querySelector('canvas') as HTMLCanvasElement
  expect(canvas.width).toBe(1100)
  expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith('2d')
  await unmount()
})

function pointer(type: string, clientX = 0, clientY = 0) {
  return new MouseEvent(type, { clientX, clientY })
}

test('follows a fine pointer with the glow and stops on unmount', async () => {
  mediaMatches.add('(pointer:fine)')
  const frames: FrameRequestCallback[] = []
  const requestFrame = vi.fn((callback: FrameRequestCallback) => frames.push(callback))
  const cancelFrame = vi.fn()
  vi.stubGlobal('requestAnimationFrame', requestFrame)
  vi.stubGlobal('cancelAnimationFrame', cancelFrame)
  await render()
  const fx = host.querySelector('.fx') as HTMLElement

  document.dispatchEvent(pointer('mouseenter'))
  expect(fx.classList.contains('on')).toBe(false)

  dispatchEvent(pointer('pointermove', 100, 200))
  expect(fx.classList.contains('on')).toBe(true)
  expect(fx.style.getPropertyValue('--mx')).toBe('100px')
  expect(fx.style.getPropertyValue('--my')).toBe('200px')
  expect(requestFrame).toHaveBeenCalledTimes(1)

  dispatchEvent(pointer('pointermove', 200, 300))
  expect(requestFrame).toHaveBeenCalledTimes(1)
  frames[0](0)
  expect(fx.style.getPropertyValue('--mx')).toBe('120px')
  expect(fx.style.getPropertyValue('--my')).toBe('220px')
  expect(requestFrame).toHaveBeenCalledTimes(2)

  document.dispatchEvent(pointer('mouseleave'))
  expect(fx.classList.contains('on')).toBe(false)
  document.dispatchEvent(pointer('mouseenter'))
  expect(fx.classList.contains('on')).toBe(true)

  await unmount()
  expect(cancelFrame).toHaveBeenCalledWith(2)
  document.dispatchEvent(pointer('mouseleave'))
  expect(fx.classList.contains('on')).toBe(true)
})

test('leaves the glow off for a coarse pointer', async () => {
  const addListener = vi.spyOn(globalThis, 'addEventListener')
  await render()
  const fx = host.querySelector('.fx') as HTMLElement

  dispatchEvent(pointer('pointermove', 100, 200))
  expect(fx.classList.contains('on')).toBe(false)
  expect(addListener.mock.calls.map(([type]) => type)).not.toContain('pointermove')
  await unmount()
})
