import { useId } from 'react'
import { renderModes } from '../../app/contracts'
import type { MuseumProgress } from '../../app/contracts'
import type { MuseumControlsProps } from '../../app/screens'
import { interfaceLabels as labels, modeLabels } from '../../i18n/fr/interface'
import '../../styles/interface.css'

function ProgressMeter({ label, progress }: { label: string; progress: MuseumProgress }) {
  const id = useId()

  return (
    <div className="museum-progress">
      <label htmlFor={id}>{label}</label>
      <div className="museum-progress__reading">
        <progress id={id} max={100} value={progress.percent} />
        <span role="status">
          <span className="museum-sr-only">{label} </span>
          {progress.restored} / {progress.total}
        </span>
      </div>
    </div>
  )
}

export function MuseumControls({
  mode,
  progress,
  roomProgress,
  canReturn,
  onModeChange,
  onReturn,
  onResetProgress,
}: MuseumControlsProps) {
  const groupName = useId()

  return (
    <section className="museum-controls" aria-label={labels.controls}>
      <div className="museum-controls__progress">
        <ProgressMeter label={labels.globalProgress} progress={progress} />
        {roomProgress && <ProgressMeter label={labels.roomProgress} progress={roomProgress} />}
      </div>

      <fieldset className="museum-modes">
        <legend>{labels.renderMode}</legend>
        <div className="museum-modes__options">
          {renderModes.map((option) => (
            <label className="museum-modes__option" key={option}>
              <input
                type="radio"
                name={groupName}
                value={option}
                checked={mode === option}
                onChange={() => onModeChange(option)}
              />
              <span>{modeLabels[option]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="museum-controls__actions">
        {canReturn && (
          <button className="museum-action museum-action--primary" type="button" onClick={onReturn}>
            {labels.returnToPresent} <span aria-hidden="true">↗</span>
          </button>
        )}
        <button
          className="museum-action"
          type="button"
          aria-disabled={progress.restored === 0}
          onClick={() => {
            if (progress.restored > 0) onResetProgress()
          }}
        >
          {labels.resetProgress}
        </button>
      </div>
    </section>
  )
}
