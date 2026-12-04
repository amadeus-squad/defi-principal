import { filterKinds } from './contracts'
import type { FilterKind, MuseumFilter } from './contracts'

export const paths = {
  landing: '/',
  gate: '/portail',
  discovery: '/discovery',
  map: '/carte/:filtre',
  room: '/salle/:filtre/:valeur',
  end: '/fin',
  list: '/liste',
} as const

export function isFilterKind(value: string | undefined): value is FilterKind {
  return filterKinds.some((kind) => kind === value)
}

export function mapPath(kind: FilterKind) {
  return `/carte/${kind}`
}

export function roomPath({ kind, value }: MuseumFilter) {
  return `/salle/${kind}/${encodeURIComponent(value)}`
}
