import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'

/**
 * Cosette's GLB is Draco-compressed. three.js ships the matching glTF decoder, so it is served from
 * node_modules instead of a copy in git or a CDN: at <base>draco/ by the dev server, and written to
 * dist/draco/ by the build (DRACOLoader asks for these file names in that folder).
 */
export const DRACO_FILES = ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']
export const DRACO_DIR = dirname(createRequire(import.meta.url).resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.js'))

const TYPES = { '.js': 'text/javascript', '.wasm': 'application/wasm' }

export function dracoDecoder({ dir = DRACO_DIR, folder = 'draco/' } = {}) {
  const read = (name) => readFile(join(dir, name))
  return {
    name: 'draco-decoder',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const prefix = `${server.config.base}${folder}`
        const path = (req.url ?? '').split('?')[0]
        const name = path.startsWith(prefix) ? path.slice(prefix.length) : ''
        if (!DRACO_FILES.includes(name)) return next()
        read(name).then((data) => {
          res.setHeader('Content-Type', TYPES[extname(name)])
          res.end(data)
        }, next)
      })
    },
    async generateBundle() {
      for (const name of DRACO_FILES) {
        this.emitFile({ type: 'asset', fileName: `${folder}${name}`, source: await read(name) })
      }
    },
  }
}
