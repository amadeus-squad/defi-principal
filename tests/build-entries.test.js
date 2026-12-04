// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { expect, test } from 'vitest'
import config from '../vite.config.js'

test('builds the page that the landing call to action opens', () => {
  const pages = Object.values(config.build.rollupOptions.input).map((file) => `/${relative(process.cwd(), file)}`)
  const landing = readFileSync('src/pages/Landing.tsx', 'utf8')
  const target = landing.match(/onEnter = '([^'#]+)/)[1]

  expect(pages).toContain('/index.html')
  expect(pages).toContain(target)
  for (const page of pages) expect(existsSync(page.slice(1))).toBe(true)
})
