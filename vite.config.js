import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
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
      // Cosette's WebGL scene (R3F canvas, GLB, shaders on the GPU) cannot run in jsdom: checked in the browser
      // with src/cosette/viewer.html. Her logic, look, voice and HUD are covered by tests/cosette*.test.ts(x).
      exclude: ['src/cosette/Mnemo3D.tsx', 'src/cosette/MnemoCompanion.tsx', 'src/cosette/viewer/**'],
      // SonarCloud requires 80% coverage on new code; hold every file to it.
      thresholds: { lines: 80, perFile: true },
    },
  },
})
