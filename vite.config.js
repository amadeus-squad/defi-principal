import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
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
