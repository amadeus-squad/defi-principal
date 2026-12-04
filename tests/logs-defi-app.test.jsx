import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../src/App'

let root
let host

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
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
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('App routes Landing, /logs, /admin and /logs/admin inside defi-principal', async () => {
  await Promise.all([
    import('../src/components/logs-defi/LogsHome'),
    import('../src/components/logs-defi/LogsAdmin'),
  ])
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)

  // Landing on /
  window.history.replaceState(null, '', '/')
  await act(() => root.render(<App />))
  expect(host.querySelector('h1')?.textContent).toBe('Un avenir possible, déplié sur quarante ans.')
  expect(host.querySelector('a[href="/src/navigation/preview.html#/portail"]')).not.toBeNull()
  const fetchBefore = window.fetch
  window.dispatchEvent(new ErrorEvent('error', { message: 'private@example.test' }))
  expect(window.fetch).toBe(fetchBefore)
  expect(fetchBefore).not.toHaveBeenCalled()

  // /logs route
  await act(() => root.unmount())
  root = createRoot(host)
  window.history.replaceState(null, '', '/logs')
  await act(() => root.render(<App />))
  await vi.waitFor(() => {
    expect(host.querySelector('h1')?.textContent).toContain('Un café, deux sucres, trois erreurs.')
  })

  // /admin route
  await act(() => root.unmount())
  root = createRoot(host)
  window.history.replaceState(null, '', '/admin')
  await act(() => root.render(<App />))
  await vi.waitFor(() => {
    expect(host.querySelector('h1')?.textContent).toContain('Accès à la console')
  })

  // /logs/admin route
  await act(() => root.unmount())
  root = createRoot(host)
  window.history.replaceState(null, '', '/logs/admin')
  await act(() => root.render(<App />))
  await vi.waitFor(() => {
    expect(host.querySelector('a[href="/logs"]')).not.toBeNull()
  })

  // Fallback unknown route redirects to /
  await act(() => root.unmount())
  root = createRoot(host)
  window.history.replaceState(null, '', '/route-inconnue')
  await act(() => root.render(<App />))
  expect(window.location.pathname).toBe('/')
})
