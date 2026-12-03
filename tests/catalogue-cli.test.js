// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest'

async function lancer(...args) {
  vi.resetModules()
  const journal = vi.spyOn(console, 'log').mockImplementation(() => {})
  const erreurs = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(process, 'argv', 'get').mockReturnValue(['node', 'scripts/catalogue.js', ...args])
  await import('../scripts/catalogue.js')
  return { sortie: journal.mock.calls.flat().join('\n'), erreurs: erreurs.mock.calls.flat().join('\n') }
}

describe('commande catalogue', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    process.exitCode = undefined
  })

  test('valide le catalogue publié', async () => {
    const { sortie } = await lancer('valider')
    expect(sortie).toMatch(/^Catalogue valide \(\d+ fiches\)\.$/)
    expect(process.exitCode).toBeUndefined()
  })

  test.each([[], ['valider', 'en-trop.csv'], ['importer'], ['importer', 'a.csv', 'b.csv']])(
    'rappelle les commandes disponibles (%j)',
    async (...args) => {
      const { erreurs } = await lancer(...args)
      expect(erreurs).toContain('npm run catalogue:importer -- chemin.csv')
      expect(process.exitCode).toBe(1)
    },
  )

  test('signale un fichier CSV introuvable sans modifier le catalogue', async () => {
    const { erreurs } = await lancer('importer', 'tests/fixtures/absent.csv')
    expect(erreurs).toContain('absent.csv')
    expect(process.exitCode).toBe(1)
  })
})
