import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { lireExpositionsCsv } from '../../scripts/importer-catalogue.js'
import { CATEGORIES, catalogueSchema } from '../../src/data/schema.js'

const moduleDonnees = 'virtual:donnees-apercu-catalogue'
const idDonnees = `\0${moduleDonnees}`
const cheminCsv = fileURLToPath(new URL('../../tests/fixtures/expositions-fictives.csv', import.meta.url))

export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  server: {
    fs: { allow: [fileURLToPath(new URL('../../', import.meta.url))] },
  },
  plugins: [{
    name: 'donnees-apercu-catalogue',
    resolveId(id) {
      if (id === moduleDonnees) return idDonnees
    },
    async load(id) {
      if (id !== idDonnees) return
      this.addWatchFile(cheminCsv)
      const fiches = catalogueSchema.parse(lireExpositionsCsv(await readFile(cheminCsv, 'utf8')))
      const expositions = fiches.map(({ id, titre, annee, pays, categorie, type, resume }) => ({
        id, titre, annee, pays, categorie, type, resume,
      }))
      return `export const categories = ${JSON.stringify(CATEGORIES)}
export const expositions = ${JSON.stringify(expositions)}`
    },
  }],
})
