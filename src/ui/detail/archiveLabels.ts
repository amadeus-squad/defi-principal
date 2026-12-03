import type { Achievement } from '../../app/contracts'
import { interfaceLabels } from '../../i18n/fr/interface'

export type RelatedArchive = Pick<Achievement, 'id' | 'title' | 'kind'>

export function archiveClassification({ kind }: Pick<Achievement, 'kind'>) {
  return kind === 'prospective' ? interfaceLabels.prospective : interfaceLabels.historical
}
