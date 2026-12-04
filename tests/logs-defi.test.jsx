import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionGlobalConfig } from 'motion/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import LogsAdmin from '../src/components/logs-defi/LogsAdmin'
import LogsErrorBoundary from '../src/components/logs-defi/ErrorBoundary'
import LogsHome from '../src/components/logs-defi/LogsHome'
import { LogsDefiProvider } from '../src/components/logs-defi/ui'

let root
let host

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
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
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
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  vi.unstubAllGlobals()
})

function button(label) {
  const match = [...host.querySelectorAll('button')].find((node) =>
    node.textContent?.includes(label),
  )
  expect(match, `button ${label}`).toBeDefined()
  return match
}

test('LogsErrorBoundary catches render errors in inline and fullPage modes', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true })
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})

  let shouldCrash = true
  function Flaky() {
    if (shouldCrash) throw new Error('private@example.test?key=secret')
    return <p>Tout va bien</p>
  }

  await act(() =>
    root.render(
      <LogsErrorBoundary apiBase="/api" fullPage>
        <Flaky />
      </LogsErrorBoundary>,
    ),
  )

  expect(host.querySelector('.logs-defi')).not.toBeNull()
  expect(host.textContent).toContain('Oups, cette partie a renversé son café.')
  expect(host.querySelector('.erreur-cafe-ref')?.textContent).toMatch(/^ERR-/)
  const [endpoint, request] = fetchMock.mock.calls[0]
  expect(endpoint).toBe('/api/log')
  expect(request).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer' })
  expect(JSON.parse(request.body)).toEqual({
    id: expect.any(String),
    ts: expect.any(String),
    level: 'CRITICAL',
    component: 'panier',
    message: 'Échec simulé du rendu du panier',
    route: '/logs',
    version: '1.0.0',
  })


  shouldCrash = false
  await act(() => button('Réessayer').click())
  expect(host.textContent).toContain('Tout va bien')
})

test('LogsHome reports only explicit demo failures', async () => {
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
  expect(fetchMock).not.toHaveBeenCalled()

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
  expect(fetchMock).toHaveBeenCalledWith('/api/boom', expect.objectContaining({ credentials: 'omit' }))
  expect(fetchMock).toHaveBeenCalledWith('/api/log', expect.objectContaining({
    body: expect.stringContaining('"status":500'),
  }))

  // 3. Rejection is handled locally and recorded without an exception payload.
  await act(() => buttons[2].click())
  expect(fetchMock).toHaveBeenCalledWith('/api/log', expect.objectContaining({
    body: expect.stringContaining('"component":"promise"'),
  }))
  fetchMock.mockRejectedValueOnce(new Error('private@example.test?key=secret'))
  await act(() => buttons[1].click())
  expect(fetchMock).toHaveBeenCalledWith('/api/log', expect.objectContaining({
    body: expect.stringContaining('Serveur de simulation injoignable'),
  }))
  expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('private@example.test')
  expect(host.querySelector('.postit-nb')?.textContent).toBe('4')
  expect(host.querySelector('.toast')?.textContent).toContain(
    'Simulation d’une erreur HTTP',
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
    null,
    { id: 'invalid-ts', ts: 'yesterday', level: 'CRITICAL', component: 'db', message: 'Invalid record' },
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

  const fetchMock = vi.fn().mockImplementation((_url, init) => {
    const headers = init?.headers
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

  function setInputValue(selector, value) {
    const el = host.querySelector(selector)
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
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
  expect(sessionStorage.getItem('adminKey')).toBeNull()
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
  const select = host.querySelector('#filtre-composant')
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
  const searchInput = host.querySelector('#recherche-logs')
  expect(document.activeElement).toBe(searchInput)
  await act(() => {
    setInputValue('#recherche-logs', 'ERR-a1b2c3')
  })
  await vi.waitFor(() => {
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1)
  })

  // The message button opens the native modal and receives focus back on close.
  const opener = host.querySelector('.message-action')
  opener.focus()
  await act(() => opener.click())
  const drawer = host.querySelector('dialog')
  expect(drawer.open).toBe(true)
  await act(() => button('Copier le rapport').click())
  expect(writeText).toHaveBeenCalled()
  await act(() => { drawer.dispatchEvent(new Event('cancel', { cancelable: true })) })
  expect(document.activeElement).toBe(opener)

  // Export JSON & PDF
  await act(() => button('Exporter JSON').click())
  await act(() => button('Exporter PDF').click())
  expect(createObjectURL).toHaveBeenCalledTimes(2)
  expect(revokeObjectURL).toHaveBeenCalledTimes(2)
  expect(anchorClick).toHaveBeenCalledTimes(2)

})
