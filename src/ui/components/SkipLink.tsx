import { interfaceLabels } from '../../i18n/fr/interface'
import '../../styles/interface.css'

export function SkipLink({ target }: { target: string }) {
  return <a className="museum-skip" href={`#${target}`}>{interfaceLabels.skipToContent}</a>
}
