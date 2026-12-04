import { categories } from '../app/contracts'
import type { Achievement, Category, FilterKind } from '../app/contracts'
import { categoryLabels, countryName } from '../i18n/fr/interface'

const frenchOrder = new Intl.Collator('fr')

export function groupValues(kind: FilterKind, achievement: Achievement): readonly string[] {
  if (kind === 'annee') return [String(achievement.year)]
  if (kind === 'pays') return achievement.countries
  return [achievement.category]
}

function groupLabel(kind: FilterKind, value: string) {
  if (kind === 'categorie') return categoryLabels[value as Category] ?? value
  if (kind === 'pays' && /^[A-Z]{2}$/.test(value)) return countryName(value)
  return value
}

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
    for (const value of groupValues(kind, achievement)) {
      const group = byValue.get(value) ?? new Map()
      group.set(achievement.id, achievement)
      byValue.set(value, group)
    }
  }

  const groups = Array.from(byValue, ([value, group]) => ({
    value,
    label: groupLabel(kind, value),
    total: group.size,
    prospective: Array.from(group.values()).filter((achievement) => achievement.kind === 'prospective').length,
  }))

  if (kind === 'annee') return groups.sort((left, right) => Number(left.value) - Number(right.value))
  if (kind === 'pays') return groups.sort((left, right) => frenchOrder.compare(left.label, right.label))
  return groups
}
