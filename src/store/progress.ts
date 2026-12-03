import type { MuseumProgress } from '../app/contracts'

export function progressFor(
  exhibitionIds: Iterable<string>,
  restoredIds: Iterable<string>,
): MuseumProgress {
  const group = new Set(exhibitionIds)
  const restored = [...new Set(restoredIds)].filter((id) => group.has(id)).length
  const total = group.size

  return { restored, total, percent: total === 0 ? 0 : (restored / total) * 100 }
}
