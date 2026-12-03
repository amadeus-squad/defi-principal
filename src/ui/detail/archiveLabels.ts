import type { Achievement } from '../../app/contracts'

export type RelatedArchive = Pick<Achievement, 'id' | 'title' | 'kind'>

export const archiveCategoryNames = {
  sante: 'Santé',
  'energie-climat': 'Énergie et climat',
  espace: 'Espace',
  'numerique-ia': 'Numérique et IA',
  transports: 'Transports',
  'environnement-alimentation': 'Environnement et alimentation',
  'societe-education': 'Société et éducation',
  'materiaux-robotique': 'Matériaux et robotique',
} satisfies Record<Achievement['category'], string>

export function archiveClassification({ kind }: Pick<Achievement, 'kind'>) {
  return kind === 'prospective' ? 'Scénario prospectif' : 'Réalisation historique'
}
