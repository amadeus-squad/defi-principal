import donnees from './catalogue.json' with { type: 'json' }

export const catalogue = /** @type {readonly import('./schema.js').Achievement[]} */ (donnees)

export { CATEGORIES, achievementSchema, catalogueSchema } from './schema.js'
export { expositionsAssociees, filtrerExpositions, grouperExpositions } from './selecteurs.js'
