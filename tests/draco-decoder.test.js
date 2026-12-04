// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import config from '../vite.config.js'
import { DRACO_DIR, DRACO_FILES, dracoDecoder } from '../scripts/draco-decoder.js'

function devServer(base = '/') {
  const plugin = dracoDecoder()
  let middleware
  plugin.configureServer({ config: { base }, middlewares: { use: (fn) => { middleware = fn } } })
  return (url) =>
    new Promise((resolve, reject) => {
      const headers = {}
      const res = { setHeader: (k, v) => { headers[k] = v }, end: (body) => resolve({ body, headers }) }
      middleware({ url }, res, (err) => (err ? reject(err) : resolve(null)))
    })
}

test('the site uses the Draco decoder shipped with three.js', () => {
  expect(config.plugins.flat().map((p) => p?.name)).toContain('draco-decoder')
  for (const name of DRACO_FILES) expect(readFileSync(join(DRACO_DIR, name)).length).toBeGreaterThan(1000)
})

test('the dev server serves the decoder files under <base>draco/ and nothing else', async () => {
  const get = devServer()
  const wasm = await get('/draco/draco_decoder.wasm?v=1')
  expect(wasm.headers['Content-Type']).toBe('application/wasm')
  expect(Buffer.compare(wasm.body, readFileSync(join(DRACO_DIR, 'draco_decoder.wasm')))).toBe(0)
  expect((await get('/draco/draco_wasm_wrapper.js')).headers['Content-Type']).toBe('text/javascript')
  expect(await get('/draco/../package.json')).toBeNull()
  expect(await get('/draco/')).toBeNull()
  expect(await get('/mnemo/mnemo.glb')).toBeNull()
  expect(await get(undefined)).toBeNull()

  const app = devServer('/app/')
  expect(await app('/draco/draco_decoder.js')).toBeNull()
  expect((await app('/app/draco/draco_decoder.js')).headers['Content-Type']).toBe('text/javascript')
})

test('a decoder file that cannot be read is passed on as an error', async () => {
  const plugin = dracoDecoder({ dir: '/nowhere' })
  let middleware
  plugin.configureServer({ config: { base: '/' }, middlewares: { use: (fn) => { middleware = fn } } })
  const next = await new Promise((resolve) => middleware({ url: '/draco/draco_decoder.js' }, {}, resolve))
  expect(next).toBeInstanceOf(Error)
})

test('the build writes the decoder files to dist/draco/', async () => {
  const emitFile = vi.fn()
  await dracoDecoder().generateBundle.call({ emitFile })
  expect(emitFile.mock.calls.map(([f]) => f.fileName)).toEqual(DRACO_FILES.map((n) => `draco/${n}`))
  expect(emitFile.mock.calls.every(([f]) => f.type === 'asset' && f.source.length > 1000)).toBe(true)
})
