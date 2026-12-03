import { fileURLToPath } from 'node:url'
import { ZodError } from 'zod'
import { afficherErreurs, importerCatalogue, lireCatalogue } from './importer-catalogue.js'

const cheminCatalogue = fileURLToPath(new URL('../src/data/catalogue.json', import.meta.url))
const [commande, cheminCsv, ...argumentsRestants] = process.argv.slice(2)

try {
  if (commande === 'valider' && cheminCsv === undefined) {
    const catalogue = await lireCatalogue(cheminCatalogue)
    console.log(`Catalogue valide (${catalogue.length} fiches).`)
  } else if (commande === 'importer' && cheminCsv && argumentsRestants.length === 0) {
    const catalogue = await importerCatalogue(cheminCsv, cheminCatalogue)
    console.log(`Import terminé. Le catalogue contient ${catalogue.length} fiches.`)
  } else {
    throw new Error('Commandes disponibles : npm run catalogue:valider ou npm run catalogue:importer -- chemin.csv')
  }
} catch (erreur) {
  console.error(erreur instanceof ZodError ? afficherErreurs(erreur) : erreur.message)
  process.exitCode = 1
}
