import { categories } from '../app/contracts'
import type { Achievement, Category, FilterKind } from '../app/contracts'

export const categoryNames: Record<Category, string> = {
  sante: 'Santé',
  'energie-climat': 'Énergie et climat',
  espace: 'Espace',
  'numerique-ia': 'Numérique et IA',
  transports: 'Transports',
  'environnement-alimentation': 'Environnement et alimentation',
  'societe-education': 'Société et éducation',
  'materiaux-robotique': 'Matériaux et robotique',
}

const countryNames = new Intl.DisplayNames('fr', { type: 'region' })
const frenchOrder = new Intl.Collator('fr')

export interface NavigationGroup {
  value: string
  label: string
  total: number
  prospective: number
}

export function navigationGroups(
  kind: FilterKind,
  achievements: readonly Achievement[],
): NavigationGroup[] {
  const byValue = new Map<string, Map<string, Achievement>>()

  if (kind === 'categorie') {
    for (const category of categories) byValue.set(category, new Map())
  }

  for (const achievement of achievements) {
    const values = kind === 'annee' ? [String(achievement.year)]
      : kind === 'pays' ? achievement.countries
      : [achievement.category]

    for (const value of values) {
      const group = byValue.get(value) ?? new Map()
      group.set(achievement.id, achievement)
      byValue.set(value, group)
    }
  }

  const groups = Array.from(byValue, ([value, group]) => {
    const label = kind === 'categorie' ? categoryNames[value as Category] ?? value
      : kind === 'pays' && /^[A-Z]{2}$/.test(value) ? countryNames.of(value) ?? value
      : value

    return {
      value,
      label,
      total: group.size,
      prospective: Array.from(group.values()).filter(({ kind }) => kind === 'prospective').length,
    }
  })

  if (kind === 'annee') return groups.sort((left, right) => Number(left.value) - Number(right.value))
  if (kind === 'pays') return groups.sort((left, right) => frenchOrder.compare(left.label, right.label))
  return groups
}
