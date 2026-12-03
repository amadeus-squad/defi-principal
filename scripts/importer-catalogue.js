import { open, readFile, rename, unlink } from 'node:fs/promises'
import { parse } from 'csv-parse/sync'
import { achievementSchema, catalogueSchema } from '../src/data/schema.js'

const COLONNES = [
  'id', 'titre', 'annee', 'pays', 'categorie', 'type', 'concours_lepine', 'resume',
  'page_1', 'page_2', 'page_3', 'page_4', 'page_5', 'source_1', 'source_2',
  'image_fichier', 'image_alt', 'image_credit', 'image_licence', 'image_generee_par_ia',
  'modele_3d', 'expositions_liees',
]

function colonnesCsv(colonnes) {
  const manquantes = COLONNES.filter((colonne) => !colonnes.includes(colonne))
  const inattendues = colonnes.filter((colonne) => !COLONNES.includes(colonne))
  if (manquantes.length || inattendues.length || new Set(colonnes).size !== colonnes.length) {
    throw new Error(`En-tête CSV invalide. Colonnes attendues : ${COLONNES.join(', ')}.`)
  }
  return colonnes
}

function liste(valeur) {
  return valeur ? valeur.split('|').map((element) => element.trim()) : []
}

function booleen(valeur, colonne) {
  if (valeur === 'oui') return true
  if (valeur === 'non') return false
  throw new Error(`${colonne} : saisir oui ou non.`)
}

export function afficherErreurs(erreur) {
  return erreur.issues.map(({ path, message }) => `${path.join('.') || 'catalogue'} : ${message}`).join('\n')
}

function convertirLigne(ligne) {
  return achievementSchema.parse({
    id: ligne.id,
    titre: ligne.titre,
    annee: /^\d{4}$/.test(ligne.annee) ? Number(ligne.annee) : Number.NaN,
    pays: liste(ligne.pays),
    categorie: ligne.categorie,
    type: ligne.type,
    concoursLepine: booleen(ligne.concours_lepine, 'concours_lepine'),
    resume: ligne.resume,
    pages: [ligne.page_1, ligne.page_2, ligne.page_3, ...[ligne.page_4, ligne.page_5].filter(Boolean)],
    sources: [ligne.source_1, ligne.source_2],
    image: {
      fichier: ligne.image_fichier,
      alt: ligne.image_alt,
      credit: ligne.image_credit,
      licence: ligne.image_licence,
      genereeParIA: booleen(ligne.image_generee_par_ia, 'image_generee_par_ia'),
    },
    ...(ligne.modele_3d ? { modele3d: ligne.modele_3d } : {}),
    expositionsLiees: liste(ligne.expositions_liees),
  })
}

export function lireExpositionsCsv(contenu) {
  const lignes = parse(contenu, {
    bom: true,
    columns: colonnesCsv,
    delimiter: ';',
    info: true,
    skip_empty_lines: true,
    trim: true,
  })
  if (!lignes.length) throw new Error('Le CSV doit contenir au moins une fiche.')

  const ids = new Set()
  return lignes.map(({ record, info }) => {
    try {
      const exposition = convertirLigne(record)
      if (ids.has(exposition.id)) throw new Error(`Identifiant répété dans le CSV : ${exposition.id}.`)
      ids.add(exposition.id)
      return exposition
    } catch (erreur) {
      const message = erreur.issues ? afficherErreurs(erreur) : erreur.message
      throw new Error(`Fiche CSV se terminant à la ligne ${info.lines} :\n${message}`, { cause: erreur })
    }
  })
}

export async function lireCatalogue(chemin) {
  return catalogueSchema.parse(JSON.parse(await readFile(chemin, 'utf8')))
}

export async function importerCatalogue(cheminCsv, cheminCatalogue) {
  const nouvellesFiches = lireExpositionsCsv(await readFile(cheminCsv, 'utf8'))
  const cheminTemporaire = `${cheminCatalogue}.tmp`
  const fichier = await open(cheminTemporaire, 'wx')

  try {
    let catalogue
    try {
      const fiches = await lireCatalogue(cheminCatalogue)
      const parId = new Map(fiches.map((fiche) => [fiche.id, fiche]))
      for (const fiche of nouvellesFiches) parId.set(fiche.id, fiche)
      catalogue = catalogueSchema.parse([...parId.values()])
      await fichier.writeFile(`${JSON.stringify(catalogue, null, 2)}\n`, 'utf8')
    } finally {
      await fichier.close()
    }
    await rename(cheminTemporaire, cheminCatalogue)
    return catalogue
  } catch (erreur) {
    await unlink(cheminTemporaire)
    throw erreur
  }
}
