// @vitest-environment node
import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { categories } from '../src/app/contracts'
import { museumAchievements } from '../src/app/museumCatalogue'

test('the production catalogue contains 20 distinct records with valid links and local illustrations', () => {
  const ids = new Set(museumAchievements.map(({ id }) => id))
  expect(ids.size).toBe(20)
  expect(museumAchievements).toHaveLength(20)
  expect(museumAchievements.filter(({ kind }) => kind === 'historical')).toHaveLength(12)

  for (const { category, image, relatedAchievements } of museumAchievements) {
    expect(categories).toContain(category)
    expect(relatedAchievements.every((id) => ids.has(id))).toBe(true)
    for (const path of [image.src, image.detailSrc]) {
      if (path) expect(existsSync(`public${decodeURIComponent(path)}`), path).toBe(true)
    }
  }
})
