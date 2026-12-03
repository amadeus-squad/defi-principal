import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'

test('mounts the French landing page from the production entry point', async () => {
  const html = readFileSync('index.html', 'utf8')
  const page = new DOMParser().parseFromString(html, 'text/html')
  document.body.replaceChildren(...page.body.children)

  await import('../src/main.jsx')

  await vi.waitFor(() => {
    expect(document.querySelector('main h1')?.textContent).toBe('Amadeus')
  })
  expect(page.documentElement.lang).toBe('fr')
  expect(page.title).toBe('Amadeus — Nuit de l’Info')
})
