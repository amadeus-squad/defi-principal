import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'

test('mounts the French landing page from the production entry point', async () => {
  // jsdom has no matchMedia; report no motion preference and a coarse pointer.
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const html = readFileSync('index.html', 'utf8')
  const page = new DOMParser().parseFromString(html, 'text/html')
  document.body.replaceChildren(...page.body.children)

  await import('../src/main.jsx')

  await vi.waitFor(() => {
    expect(document.querySelector('h1')?.textContent).toBe('Un avenir possible, déplié sur quarante ans.')
  })
  expect(page.documentElement.lang).toBe('fr')
  expect(page.title).toBe('Archive de l’Humanité · 2006–2046')
})
