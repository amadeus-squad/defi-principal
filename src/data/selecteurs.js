/** @typedef {import('./schema.js').Achievement} Achievement */
/** @typedef {{ annee?: number|string, pays?: string, categorie?: string }} Filtres */
/** @typedef {keyof Filtres} Axe */

/**
 * @param {readonly Achievement[]} expositions
 * @param {Filtres} filtres
 */
export function filtrerExpositions(expositions, { annee, pays, categorie } = {}) {
  const anneeSelectionnee = typeof annee === 'string' && /^\d{4}$/.test(annee)
    ? Number(annee)
    : annee

  return expositions.filter((exposition) => (
    (anneeSelectionnee === undefined || exposition.annee === anneeSelectionnee)
    && (pays === undefined || exposition.pays.includes(pays))
    && (categorie === undefined || exposition.categorie === categorie)
  ))
}

/**
 * @param {readonly Achievement[]} expositions
 * @param {Axe} axe
 * @returns {Map<number|string, Achievement[]>}
 */
export function grouperExpositions(expositions, axe) {
  if (axe !== 'annee' && axe !== 'pays' && axe !== 'categorie') {
    throw new RangeError(`Axe de regroupement inconnu : ${axe}.`)
  }

  const groupes = new Map()
  for (const exposition of expositions) {
    const valeurs = axe === 'pays' ? exposition.pays : [exposition[axe]]
    for (const valeur of valeurs) {
      const groupe = groupes.get(valeur)
      if (groupe) {
        groupe.push(exposition)
      } else {
        groupes.set(valeur, [exposition])
      }
    }
  }

  // Les axes ont des clés homogènes : des années ou des identifiants ASCII.
  return new Map([...groupes].sort(([a], [b]) => (a < b ? -1 : 1)))
}

/**
 * @param {readonly Achievement[]} expositions
 * @param {Achievement} exposition
 */
export function expositionsAssociees(expositions, exposition) {
  const parId = new Map(expositions.map((element) => [element.id, element]))
  return exposition.expositionsLiees.flatMap((id) => {
    const cible = parId.get(id)
    return cible ? [cible] : []
  })
}
