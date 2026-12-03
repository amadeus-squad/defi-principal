import { whereAlpha2 } from 'iso-3166-1'
import { z } from 'zod'

export const CATEGORIES = Object.freeze({
  sante: 'Santé',
  'energie-climat': 'Énergie et climat',
  espace: 'Espace',
  'numerique-ia': 'Numérique et IA',
  transports: 'Transports',
  'environnement-alimentation': 'Environnement et alimentation',
  'societe-education': 'Société et éducation',
  'materiaux-robotique': 'Matériaux et robotique',
})

const texte = z.string().trim().min(1, 'Ce champ est obligatoire.')
const identifiant = texte.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Utiliser un identifiant en minuscules séparé par des tirets.')
const codePays = texte.regex(/^[A-Z]{2}$/, 'Attendu : un code ISO 3166-1 alpha-2 en majuscules.')
  .refine((code) => Boolean(whereAlpha2(code)), 'Code pays ISO 3166-1 inconnu.')
const source = z.url({ protocol: /^https?$/, normalize: true })
const codesCategorie = /** @type {(keyof typeof CATEGORIES)[]} */ (Object.keys(CATEGORIES))

export const achievementSchema = z.strictObject({
  id: identifiant,
  titre: texte,
  annee: z.int().min(2006).max(2046),
  pays: z.array(codePays).min(1).refine(
    (codes) => new Set(codes).size === codes.length,
    'Les pays doivent être distincts.',
  ),
  categorie: z.enum(codesCategorie),
  type: z.enum(['historique', 'prospectif']),
  concoursLepine: z.boolean(),
  resume: texte.max(160),
  pages: z.array(texte.max(600)).min(3).max(5),
  sources: z.tuple([source, source]).refine(
    ([premiere, deuxieme]) => premiere !== deuxieme,
    'Les deux liens de source doivent être distincts.',
  ),
  image: z.strictObject({
    fichier: texte.regex(/^images\/(?:[\w-]+\/)*[\w-]+\.(?:avif|jpe?g|png|svg|webp)$/i, 'Indiquer un chemin sous images/.'),
    alt: texte,
    credit: texte,
    licence: texte,
    genereeParIA: z.boolean(),
  }),
  modele3d: texte.regex(/^models\/(?:[\w-]+\/)*[\w-]+\.glb$/i, 'Indiquer un fichier GLB sous models/.').optional(),
  expositionsLiees: z.array(identifiant).refine(
    (ids) => new Set(ids).size === ids.length,
    'Les expositions liées doivent être distinctes.',
  ),
})

/** @typedef {z.infer<typeof achievementSchema>} Achievement */

export const catalogueSchema = z.array(achievementSchema).superRefine((expositions, contexte) => {
  const ids = new Set()

  expositions.forEach(({ id }, index) => {
    if (ids.has(id)) {
      contexte.addIssue({ code: 'custom', path: [index, 'id'], message: `Identifiant en double : ${id}.` })
    }
    ids.add(id)
  })

  expositions.forEach(({ id, expositionsLiees }, index) => {
    expositionsLiees.forEach((cible, position) => {
      if (cible === id || !ids.has(cible)) {
        contexte.addIssue({
          code: 'custom',
          path: [index, 'expositionsLiees', position],
          message: cible === id
            ? 'Une exposition ne peut pas se référencer elle-même.'
            : `Exposition liée introuvable : ${cible}.`,
        })
      }
    })
  })
})
