// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { importerCatalogue, lireCatalogue, lireExpositionsCsv } from '../scripts/importer-catalogue.js'
import {
  achievementSchema,
  catalogueSchema,
  expositionsAssociees,
  filtrerExpositions,
  grouperExpositions,
} from '../src/data/index.js'

const exemple = await readFile(new URL('./fixtures/expositions-fictives.csv', import.meta.url), 'utf8')
const fiches = lireExpositionsCsv(exemple)

describe('schéma du catalogue', () => {
  test('valide le catalogue vide et les six exemples, y compris les limites de période', () => {
    expect(catalogueSchema.parse([])).toEqual([])
    expect(catalogueSchema.parse(fiches)).toHaveLength(6)
    expect(fiches.map(({ annee }) => annee)).toContain(2006)
    expect(fiches.find(({ annee }) => annee === 2046)).toMatchObject({
      type: 'prospectif',
      pays: ['MR', 'SN'],
      modele3d: 'models/tests/serre.glb',
    })
    expect(fiches[0].modele3d).toBeUndefined()
  })

  test.each([
    { annee: 2005 },
    { annee: 2047 },
    { pays: ['ZZ'] },
    { pays: ['FR', 'FR'] },
    { categorie: 'inconnue' },
    { resume: 'x'.repeat(161) },
    { pages: ['Une seule page'] },
    { pages: ['Première', 'Deuxième', 'x'.repeat(601)] },
    { sources: ['https://archives.example', 'https://archives.example/'] },
    { sources: ['ftp://archives.example', 'https://revue.example'] },
    { image: { ...fiches[0].image, credit: '' } },
    { image: { ...fiches[0].image, fichier: 'images/../photo.webp' } },
    { modele3d: 'models/atelier.obj' },
  ])('rejette une fiche invalide avec %j', (champs) => {
    expect(achievementSchema.safeParse({ ...fiches[0], ...champs }).success).toBe(false)
  })

  test('signale l’emplacement des doublons et des liens invalides', () => {
    const resultat = catalogueSchema.safeParse([
      { ...fiches[0], expositionsLiees: ['atelier-solaire', 'inconnue'] },
      { ...fiches[0], expositionsLiees: [] },
    ])
    expect(resultat.error?.issues.map(({ path }) => path)).toEqual([
      [1, 'id'], [0, 'expositionsLiees', 0], [0, 'expositionsLiees', 1],
    ])
  })
})

describe('sélecteurs des cartes', () => {
  test('combine les critères et accepte une année issue de la route', () => {
    expect(filtrerExpositions(fiches, { annee: '2018', pays: 'MR', categorie: 'societe-education' }))
      .toEqual([fiches[2]])
    expect(filtrerExpositions(fiches, { annee: '20' })).toEqual([])
    expect(filtrerExpositions(fiches, { annee: 2027 })).toEqual([])
    expect(filtrerExpositions(fiches, { categorie: 'espace' })).toEqual([])
  })

  test('regroupe selon chaque axe, avec une fiche dans tous ses pays', () => {
    const pays = grouperExpositions(fiches, 'pays')
    expect([...pays.keys()]).toEqual(['FR', 'MR', 'SN'])
    expect(pays.get('FR')).toContain(fiches[0])
    expect(pays.get('MR')).toContain(fiches[0])
    expect(grouperExpositions(fiches, 'annee').get(2018)).toEqual([fiches[1], fiches[2]])
    expect(grouperExpositions(fiches, 'categorie').get('societe-education')).toEqual([fiches[1], fiches[2]])
    expect(grouperExpositions([], 'pays').size).toBe(0)
    expect(() => grouperExpositions(fiches, 'inconnu')).toThrow(RangeError)
  })

  test('résout les expositions liées dans l’ordre éditorial', () => {
    expect(expositionsAssociees(fiches, fiches[4])).toEqual([fiches[0], fiches[2]])
    expect(expositionsAssociees(fiches, fiches[1])).toEqual([])
  })
})

describe('import CSV', () => {
  const [entete, atelier] = exemple.split('\n')

  test('lit un BOM UTF-8 et les champs cités, multilignes ou contenant un séparateur', () => {
    const [, bibliotheque] = lireExpositionsCsv(`\uFEFF${exemple}`)
    expect(bibliotheque.titre).toBe('Bibliothèque "Nomade"')
    expect(bibliotheque.resume).toContain(';')
    expect(bibliotheque.pages[0]).toContain('\n')
  })

  test('rejette les colonnes inconnues et les IDs répétés dans le même import', () => {
    expect(() => lireExpositionsCsv(exemple.replace('image_alt', 'colonne_inconnue'))).toThrow('En-tête CSV invalide')
    expect(() => lireExpositionsCsv(`${entete}\n${atelier}\n${atelier}`)).toThrow('ligne 3')
  })

  test('fusionne les fiches par ID et conserve le fichier si une relation est invalide', async () => {
    const dossier = await mkdtemp(join(tmpdir(), 'amadeus-catalogue-'))
    try {
      const catalogue = join(dossier, 'catalogue.json')
      const csv = join(dossier, 'expositions.csv')
      await writeFile(catalogue, '[]\n')
      await writeFile(csv, exemple)
      await importerCatalogue(csv, catalogue)
      expect(await lireCatalogue(catalogue)).toStrictEqual(fiches)

      await writeFile(csv, `${entete}\n${atelier.replace('Atelier solaire;', 'Atelier solaire revisité;')}`)
      await importerCatalogue(csv, catalogue)
      const apresImport = await readFile(catalogue, 'utf8')
      expect(await lireCatalogue(catalogue)).toEqual([
        { ...fiches[0], titre: 'Atelier solaire revisité' },
        ...fiches.slice(1),
      ])

      await writeFile(csv, `${entete}\n${atelier.replace(';;ecole-radio', ';;fiche-inconnue')}`)
      await expect(importerCatalogue(csv, catalogue)).rejects.toThrow('fiche-inconnue')
      expect(await readFile(catalogue, 'utf8')).toBe(apresImport)
      await expect(readFile(`${catalogue}.tmp`)).rejects.toMatchObject({ code: 'ENOENT' })

      await writeFile(`${catalogue}.tmp`, 'Écriture en cours')
      await expect(importerCatalogue(csv, catalogue)).rejects.toMatchObject({ code: 'EEXIST' })
      expect(await readFile(`${catalogue}.tmp`, 'utf8')).toBe('Écriture en cours')
    } finally {
      await rm(dossier, { recursive: true, force: true })
    }
  })
})
