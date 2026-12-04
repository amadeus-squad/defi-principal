import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { dracoDecoder } from './scripts/draco-decoder.js'

export default defineConfig({
  plugins: [react(), dracoDecoder()],
  build: {
    rollupOptions: {
      // The landing page links to the navigation preview until the screens are wired into the router.
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        navigation: fileURLToPath(new URL('./src/navigation/preview.html', import.meta.url)),
        cosette: fileURLToPath(new URL('./src/cosette/viewer.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'jsdom',
    alias: {
      'virtual:donnees-apercu-catalogue': fileURLToPath(new URL('./tests/fixtures/donnees-apercu.js', import.meta.url)),
    },
    coverage: {
      include: ['src/**/*.{js,jsx,ts,tsx}', 'scripts/**/*.js', 'examples/**/*.{js,jsx,ts,tsx}'],
      // SonarCloud requires 80% coverage on new code; hold every file to it.
      thresholds: { lines: 80, perFile: true },
    },
  },
})
