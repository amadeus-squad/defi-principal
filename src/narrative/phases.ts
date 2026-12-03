export type NarrativePhase =
  | 'unknown'
  | 'discovery'
  | 'revelation'
  | 'exploration'
  | 'returning'
  | 'present'

export type NarrativeAction =
  | 'enterGate'
  | 'startRevelation'
  | 'revealFuture'
  | 'finishReturn'

const transitions: Record<NarrativeAction, Partial<Record<NarrativePhase, NarrativePhase>>> = {
  enterGate: { unknown: 'discovery' },
  startRevelation: { discovery: 'revelation' },
  revealFuture: { discovery: 'exploration', revelation: 'exploration' },
  finishReturn: { returning: 'present' },
}

export function nextPhase(phase: NarrativePhase, action: NarrativeAction): NarrativePhase {
  return transitions[action][phase] ?? phase
}
