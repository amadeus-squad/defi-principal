export const categories = [
  'sante',
  'energie-climat',
  'espace',
  'numerique-ia',
  'transports',
  'environnement-alimentation',
  'societe-education',
  'materiaux-robotique',
] as const

export type Category = (typeof categories)[number]

export interface Achievement {
  id: string
  title: string
  year: number
  countries: readonly string[]
  category: Category
  kind: 'historical' | 'prospective'
  lepine: boolean
  summary: string
  story: {
    problem: string
    discovery: string
    humanImpact: string
    futurePotential: string
  }
  memoryFragment?: string
  relatedAchievements: readonly string[]
  image: { src: string; detailSrc?: string; alt: string; credit: string; license: string }
  model?: string
  sources: readonly { label: string; url: string }[]
}

export const filterKinds = ['annee', 'pays', 'categorie'] as const
export type FilterKind = (typeof filterKinds)[number]
export type MuseumFilter = { kind: FilterKind; value: string }

export const renderModes = ['full', 'light', 'text'] as const
export type RenderMode = (typeof renderModes)[number]
export type DetailMode = 'card' | 'book'

export interface MuseumPreferences {
  renderMode: RenderMode
}

export interface MuseumProgress {
  restored: number
  total: number
  percent: number
}
