import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { MotionGlobalConfig } from 'motion/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  LogsAdmin,
  LogsDefiProvider,
  LogsErrorBoundary,
  LogsHome,
  VERSION,
  installLogHandlers,
  log,
} from '../src/components/logs-defi'

let root: Root
let host: HTMLDivElement

function stubObservers() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  MotionGlobalConfig.skipAnimations = true
  stubObservers()
  sessionStorage.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  MotionGlobalConfig.skipAnimations = false
  await act(() => root.unmount())
  host.remove()
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function button(label: string) {
  const match = [...host.querySelectorAll('button')].find((node) =>
    node.textContent?.includes(label),
  )
  expect(match, `button ${label}`).toBeDefined()
  return match as HTMLButtonElement
}

test('log posts an entry and installLogHandlers captures window errors, rejections and failed fetches', async () => {
  vi.resetModules()
  const fetchMock = vi.fn().mockImplementation((url: string) => {
    if (url === '/obs/fail') return Promise.resolve({ ok: false, status: 503 })
    if (url === '/obs/down') return Promise.reject(new Error('offline'))
    return Promise.resolve({ ok: true, status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)

  const mod = await import('../src/components/logs-defi')
  expect(mod.VERSION).toBe(VERSION)
  const entry = mod.log('ERROR', 'api', 'Echec test', {
    apiBase: '/custom/api/',
    requestId: 'req-1',
  })
  expect(entry.level).toBe('ERROR')
  expect(entry.component).toBe('api')
  expect(entry.message).toBe('Echec test')
  expect(fetchMock).toHaveBeenCalledWith(
    '/custom/api/log',
    expect.objectContaining({ method: 'POST', keepalive: true }),
  )

  mod.installLogHandlers({ apiBase: '/obs/' })
  // Second call is idempotent
  mod.installLogHandlers({ apiBase: '/obs' })

  await window.fetch('/obs/ok')
  await window.fetch('/obs/fail')
  await expect(window.fetch('/obs/down')).rejects.toThrow('offline')

  window.dispatchEvent(
    new ErrorEvent('error', {
      message: 'Boom global',
      error: new Error('Boom global'),
    }),
  )
  const rejectionEvent = new Event('unhandledrejection') as PromiseRejectionEvent & {
    reason: Error
  }
  Object.defineProperty(rejectionEvent, 'reason', { value: new Error('Rejet global') })
  window.dispatchEvent(rejectionEvent)

  const logPayloads = fetchMock.mock.calls
    .filter(([url]) => url === '/obs/log')
    .map(([, init]) => JSON.parse(init.body as string))

  expect(logPayloads.some((p) => p.component === 'api' && p.status === 503)).toBe(true)
  expect(
    logPayloads.some((p) => p.level === 'CRITICAL' && String(p.message).includes('Réseau injoignable')),
  ).toBe(true)
  expect(logPayloads.some((p) => p.component === 'global' && p.message === 'Boom global')).toBe(true)
  expect(logPayloads.some((p) => p.component === 'promise' && p.message === 'Rejet global')).toBe(true)
})

test('LogsErrorBoundary catches render errors in inline and fullPage modes', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})

  let shouldCrash = true
  function Flaky() {
    if (shouldCrash) throw new Error('Crash test')
    return <p>Tout va bien</p>
  }

  await act(() =>
    root.render(
      <LogsErrorBoundary name="panier" apiBase="/api" fullPage>
        <Flaky />
      </LogsErrorBoundary>,
    ),
  )

  expect(host.querySelector('.logs-defi')).not.toBeNull()
  expect(host.textContent).toContain('Oups, cette partie a renversé son café.')
  expect(host.querySelector('.erreur-cafe-ref')?.textContent).toMatch(/^ERR-/)

  shouldCrash = false
  await act(() => button('Réessayer').click())
  expect(host.textContent).toContain('Tout va bien')
})

test('LogsHome triggers render crash, HTTP 500 and unhandled promise rejection', async () => {
  vi.useFakeTimers()
  const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500 })
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})

  await act(() =>
    root.render(
      <LogsDefiProvider apiBase="/api" adminHref="/admin" homeHref="/">
        <LogsHome />
      </LogsDefiProvider>,
    ),
  )

  expect(host.querySelector('h1')?.textContent).toContain('Un café, deux sucres, trois erreurs.')
  expect(host.querySelector('.postit-nb')?.textContent).toBe('0')

  const buttons = [...host.querySelectorAll('button')].filter((b) =>
    b.textContent?.includes('Renverser'),
  )
  expect(buttons).toHaveLength(3)

  // 1. Panier render error
  await act(() => buttons[0].click())
  expect(host.querySelector('.postit-nb')?.textContent).toBe('1')
  expect(host.textContent).toContain('Oups, cette partie a renversé son café.')

  // 2. HTTP 500
  await act(() => buttons[1].click())
  expect(host.querySelector('.postit-nb')?.textContent).toBe('2')
  expect(fetchMock).toHaveBeenCalledWith('/api/boom')

  // 3. Unhandled promise rejection (spy Promise.reject so Vitest runner stays clean)
  const rejectSpy = vi
    .spyOn(Promise, 'reject')
    .mockImplementation(() => Promise.resolve())
  await act(() => buttons[2].click())
  expect(rejectSpy).toHaveBeenCalledWith(expect.any(Error))
  expect(host.querySelector('.postit-nb')?.textContent).toBe('3')
  expect(host.querySelector('.toast')?.textContent).toContain(
    'Promesse rejetée envoyée au journal',
  )

  await act(() => {
    vi.advanceTimersByTime(3300)
  })
  vi.useRealTimers()
})

test('LogsAdmin authenticates, filters, opens detail drawer, copies and exports JSON & PDF', async () => {
  const now = new Date()
  const h1 = new Date(now.getTime() - 20 * 60 * 1000).toISOString()
  const h2 = new Date(now.getTime() - 3 * 3600 * 1000).toISOString()
  const old = new Date(now.getTime() - 48 * 3600 * 1000).toISOString()

  const sampleLogs = [
    {
      id: 'a1b2c3',
      ts: h1,
      level: 'CRITICAL',
      component: 'db',
      message: 'Connexion refusée — € test (parenthèse)\\slash œuf…',
      route: '/api/boom',
      version: '1.0.0',
    },
    {
      id: 'd4e5f6',
      ts: h1,
      level: 'CRITICAL',
      component: 'db',
      message: 'Connexion refusée — € test (parenthèse)\\slash œuf…',
      route: '/api/boom',
      version: '1.0.0',
    },
    {
      id: '998877',
      ts: h2,
      level: 'WARNING',
      component: 'api',
      message: 'Latence élevée',
      route: '/logs',
      version: '1.0.0',
    },
    {
      id: '112233',
      ts: old,
      level: 'ERROR',
      component: 'panier',
      message: 'Ancienne erreur hors 24h',
      route: '/',
      version: '1.0.0',
    },
  ]

  const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
    const headers = init?.headers as Record<string, string> | undefined
    if (headers?.['x-admin-key'] === 'secret') {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleLogs) })
    }
    return Promise.resolve({ ok: false, status: 401 })
  })
  vi.stubGlobal('fetch', fetchMock)

  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })

  const createObjectURL = vi.fn(() => 'blob:mock')
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })
  const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

  await act(() =>
    root.render(
      <LogsAdmin apiBase="/api" homeHref="/logs" title="Console test" />,
    ),
  )

  function setInputValue(selector: string, value: string) {
    const el = host.querySelector(selector) as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }

  await act(async () => {
    setInputValue('#admin-key', 'wrong')
  })
  await act(async () => {
    button('Ouvrir la console').click()
  })
  await vi.waitFor(() => {
    expect(host.textContent).toContain('Mot de passe incorrect.')
  })

  // Re-query #admin-key because secousseLogin key remounts the login form
  await act(async () => {
    setInputValue('#admin-key', 'secret')
  })
  await act(async () => {
    button('Ouvrir la console').click()
  })
  await vi.waitFor(() => {
    expect(host.querySelector('h1')?.textContent).toBe('Console test')
  })
  expect(sessionStorage.getItem('adminKey')).toBe('secret')
  expect(host.querySelectorAll('tbody tr')).toHaveLength(2)

  // Period filter -> Tout shows the 48h old log too
  await act(() => button('Tout').click())
  expect(host.querySelectorAll('tbody tr')).toHaveLength(3)

  // Severity chip -> CRITICAL
  await act(() => button('CRITICAL').click())
  await vi.waitFor(() => {
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1)
  })
  await act(() => button('Tous').click())
  await vi.waitFor(() => {
    expect(host.querySelectorAll('tbody tr')).toHaveLength(3)
  })

  // Component select
  const select = host.querySelector('#filtre-composant') as HTMLSelectElement
  await act(() => {
    select.value = 'api'
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await vi.waitFor(() => {
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1)
  })
  await act(() => {
    select.value = ''
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await vi.waitFor(() => {
    expect(host.querySelectorAll('tbody tr')).toHaveLength(3)
  })

  // Keyboard "/" focuses search input & search by ERR-xxxxxx
  await act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }))
  })
  const searchInput = host.querySelector('#recherche-logs') as HTMLInputElement
  expect(document.activeElement).toBe(searchInput)
  await act(() => {
    setInputValue('#recherche-logs', 'ERR-a1b2c3')
  })
  await vi.waitFor(() => {
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1)
  })

  // Open detail drawer via row click, copy report, close with Escape
  await act(() => host.querySelector('tbody tr')!.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  expect(host.querySelector('[role="dialog"]')).not.toBeNull()
  await act(() => button('Copier le rapport').click())
  expect(writeText).toHaveBeenCalled()
  await act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })

  // Export JSON & PDF
  await act(() => button('Exporter JSON').click())
  await act(() => button('Exporter PDF').click())
  expect(createObjectURL).toHaveBeenCalledTimes(2)
  expect(revokeObjectURL).toHaveBeenCalledTimes(2)
  expect(anchorClick).toHaveBeenCalledTimes(2)

  // Ensure imported references stay typed
  expect(typeof installLogHandlers).toBe('function')
  expect(typeof log).toBe('function')
})
