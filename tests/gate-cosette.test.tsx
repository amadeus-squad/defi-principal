import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import GateCosette from '../src/scenes/gate/GateCosette'

const camera = vi.hoisted(() => ({ lookAt: vi.fn() }))

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children, onCreated }: {
    children: ReactNode
    onCreated: (state: { camera: typeof camera }) => void
  }) => {
    onCreated({ camera })
    return <>{children}</>
  },
}))

vi.mock('../src/cosette/Mnemo3D', () => ({
  Mnemo3D: ({ clip, reducedMotion }: { clip: string; reducedMotion: boolean }) => (
    <div data-clip={clip} data-reduced={reducedMotion} />
  ),
}))

test('the gate frames Cosette and gives the model the reduced-motion preference', async () => {
  const host = document.createElement('div')
  const root = createRoot(host)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    await act(() => root.render(<GateCosette />))
    expect(camera.lookAt).toHaveBeenCalledWith(0, 0.55, 0)
    expect(host.querySelector('[data-clip="idle"]')?.getAttribute('data-reduced')).toBe('true')
  } finally {
    await act(() => root.unmount())
    consoleError.mockRestore()
    vi.unstubAllGlobals()
  }
})
