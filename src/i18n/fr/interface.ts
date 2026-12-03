import type { Category, RenderMode } from '../../app/contracts'

export const modeLabels = {
  full: 'Complet',
  light: 'Léger',
  text: 'Texte',
} satisfies Record<RenderMode, string>

export const categoryLabels = {
  sante: 'Santé',
  'energie-climat': 'Énergie et climat',
  espace: 'Espace',
  'numerique-ia': 'Numérique et IA',
  transports: 'Transports',
  'environnement-alimentation': 'Environnement et alimentation',
  'societe-education': 'Société et éducation',
  'materiaux-robotique': 'Matériaux et robotique',
} satisfies Record<Category, string>

export const interfaceLabels = {
  controls: 'Commandes du musée',
  renderMode: 'Mode de rendu',
  globalProgress: 'Souvenirs restaurés dans le musée',
  roomProgress: 'Souvenirs restaurés dans la salle',
  resetProgress: 'Effacer les souvenirs',
  returnToPresent: 'Revenir en 2026',
  backToMap: 'Retour à la carte',
  skipToContent: 'Aller au contenu',
  exhibitions: 'Expositions',
  emptyExhibitions: 'Aucune exposition à afficher.',
  historical: 'Réalisation historique',
  prospective: 'Scénario prospectif',
  lepine: 'Concours Lépine',
} as const

const countries = new Intl.DisplayNames('fr', { type: 'region' })

export function countryName(code: string) {
  return countries.of(code) ?? code
}

export function exhibitionCount(count: number) {
  return `${count} exposition${count > 1 ? 's' : ''}`
}
