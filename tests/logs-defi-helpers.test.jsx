import { expect, test } from 'vitest'
import { normalizeApiBase } from '../src/components/logs-defi/logger'
import { buildLogsPdfBlob } from '../src/components/logs-defi/pdf'
import { formatDateFr, formatTempsRelatif } from '../src/components/logs-defi/ui'

test('formatters and buildLogsPdfBlob handle edge cases and multi-page output', async () => {
  expect(normalizeApiBase('/api///')).toBe('/api')
  expect(normalizeApiBase('')).toBe('/api')

  expect(formatDateFr(null)).toBe('—')
  expect(formatTempsRelatif(null)).toBe('—')
  expect(formatTempsRelatif(new Date().toISOString())).toBe("à l'instant")
  expect(formatTempsRelatif(new Date(Date.now() - 5 * 60 * 1000).toISOString())).toContain('il y a 5 min')
  expect(formatTempsRelatif(new Date(Date.now() - 2 * 3600 * 1000).toISOString())).toContain('il y a 2 h')
  expect(formatTempsRelatif(new Date(Date.now() - 3 * 86400 * 1000).toISOString())).toContain('il y a 3 j')

  const manyLogs = Array.from({ length: 55 }, (_, i) => ({
    id: `id${i}`,
    ts: '2026-12-04T01:00:00.000Z',
    level: i % 2 === 0 ? 'CRITICAL' : 'WARNING',
    component: 'db',
    message: `Erreur longue numéro ${i} avec mots supplémentaires pour tester le retour à la ligne automatique dans le PDF`,
  }))
  const blob = buildLogsPdfBlob({
    logs: manyLogs,
    groups: [
      {
        level: 'CRITICAL',
        component: 'db',
        count: 55,
        message: 'Erreur très longue '.repeat(12),
      },
    ],
    critiques: 28,
    periodeLabel: '24 h',
    level: 'CRITICAL',
    component: 'db',
    query: 'test',
  })

  expect(blob.type).toBe('application/pdf')
  const pdfText = await blob.text()
  expect(pdfText.startsWith('%PDF-1.4')).toBe(true)
  expect(pdfText).toContain('Page 1 /')
  expect(pdfText).toContain('%%EOF')
})
