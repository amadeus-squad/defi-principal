// @vitest-environment node
import { describe, expect, test } from 'vitest'
import configApercu from '../examples/catalogue/vite.config.js'

describe('configuration de l’aperçu', () => {
  test('fournit les fiches fictives sous forme de module virtuel', async () => {
    const [plugin] = configApercu.plugins
    const id = plugin.resolveId('virtual:donnees-apercu-catalogue')
    expect(plugin.resolveId('autre')).toBeUndefined()
    const surveilles = []
    const contexte = { addWatchFile: (chemin) => surveilles.push(chemin) }
    expect(await plugin.load.call(contexte, 'autre')).toBeUndefined()
    const code = await plugin.load.call(contexte, id)
    expect(surveilles[0]).toMatch(/expositions-fictives\.csv$/)
    const fiches = JSON.parse(code.match(/export const expositions = (.*)$/m)[1])
    expect(fiches).toHaveLength(6)
    expect(Object.keys(fiches[0])).toEqual(['id', 'titre', 'annee', 'pays', 'categorie', 'type', 'resume'])
  })
})
