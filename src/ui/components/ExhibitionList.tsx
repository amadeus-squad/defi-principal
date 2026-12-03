import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { categoryLabels, countryName, exhibitionCount, interfaceLabels as labels } from '../../i18n/fr/interface'
import '../../styles/interface.css'

export const exhibitionListContentId = 'contenu-principal'

export function ExhibitionList({
  achievements,
  onSelect,
  onBack,
}: ComponentProps<MuseumScreens['List']>) {
  return (
    <main className="exhibition-list" id={exhibitionListContentId} tabIndex={-1}>
      <header className="exhibition-list__header">
        {onBack && (
          <button className="museum-action" type="button" onClick={onBack}>
            <span aria-hidden="true">←</span> {labels.backToMap}
          </button>
        )}
        <h1>{labels.exhibitions}</h1>
        {achievements.length > 0 && (
          <p className="exhibition-list__count">{exhibitionCount(achievements.length)}</p>
        )}
      </header>

      {achievements.length === 0 ? (
        <p className="exhibition-list__empty">{labels.emptyExhibitions}</p>
      ) : (
        <ul className="exhibition-list__items" role="list">
          {achievements.map((achievement) => (
            <li className="exhibition-list__item" key={achievement.id} data-kind={achievement.kind}>
              <time className="exhibition-list__year" dateTime={String(achievement.year)}>
                {achievement.year}
              </time>
              <div className="exhibition-list__body">
                <h2>
                  <button
                    className="exhibition-list__select"
                    type="button"
                    onClick={() => onSelect(achievement.id)}
                  >
                    {achievement.title} <span aria-hidden="true">↗</span>
                  </button>
                </h2>
                <p>{achievement.summary}</p>
              </div>
              <div className="exhibition-list__metadata">
                <p className="exhibition-list__kind">
                  {achievement.kind === 'prospective' ? labels.prospective : labels.historical}
                </p>
                <p>{categoryLabels[achievement.category]}</p>
                {achievement.countries.length > 0 && (
                  <p>{achievement.countries.map(countryName).join(', ')}</p>
                )}
                {achievement.lepine && <p>{labels.lepine}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
