import type { ComponentProps } from 'react'
import { NavLink } from 'react-router-dom'
import { filterKinds } from '../../app/contracts'
import type { FilterKind } from '../../app/contracts'
import { mapPath } from '../../app/paths'
import type { MuseumScreens } from '../../app/screens'
import { exhibitionCount } from '../../i18n/fr/interface'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { navigationGroups } from '../../navigation/groups'
import type { NavigationGroup } from '../../navigation/groups'
import countryPositions from './country-positions.json'
import '../../navigation/navigation.css'
import './map.css'

const mapNames: Record<FilterKind, string> = {
  annee: 'Par année',
  pays: 'Par pays',
  categorie: 'Par catégorie',
}

const mapTitles: Record<FilterKind, string> = {
  annee: 'Chronologie',
  pays: 'Carte du monde',
  categorie: 'Constellations thématiques',
}

const yearTicks = [2006, 2016, 2026, 2036, 2046]
const positions: Partial<Record<string, number[]>> = countryPositions

export function ArchiveMap({
  kind,
  mode,
  achievements,
  onOpenGroup,
}: ComponentProps<MuseumScreens['Map']>) {
  const groups = navigationGroups(kind, achievements)

  return (
    <main className="museum-nav museum-map" data-mode={mode}>
      <div className="museum-nav__frame">
        <header className="museum-map__header">
          <p className="museum-nav__metadata">Archives de l’humanité</p>
          <NavigationHeading title={mapTitles[kind]} />
          <nav aria-label="Explorer les archives">
            {filterKinds.map((filter) => (
              <NavLink key={filter} to={mapPath(filter)} end>{mapNames[filter]}</NavLink>
            ))}
          </nav>
        </header>

        {kind === 'annee' && (
          <div className="museum-timeline" role="img" aria-label="Chronologie de 2006 à 2046">
            <div className="museum-timeline__scale">
              {groups.map(({ value }) => (
                <i key={value} style={{ left: `${((Number(value) - 2006) / 40) * 100}%` }} />
              ))}
            </div>
            <div className="museum-timeline__ticks">
              {yearTicks.map((year) => <span key={year}>{year}</span>)}
            </div>
          </div>
        )}

        {kind === 'pays' && mode !== 'text' && groups.length > 0 && (
          <div className="museum-world" role="group" aria-label="Pays sur le planisphère">
            {groups.map(({ value, label }) => {
              const position = positions[value]
              if (!position) return null
              const [x, y] = position
              return (
                <button
                  key={value}
                  type="button"
                  title={label}
                  aria-label={`Ouvrir la salle pour ${label}`}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  onClick={() => onOpenGroup(value)}
                />
              )
            })}
          </div>
        )}

        {groups.length > 0 && (
          <ul className="museum-map__groups" data-kind={kind} aria-label="Salles">
            {groups.map((group) => (
              <li key={group.value}>
                <GroupButton group={group} constellation={kind === 'categorie'} onOpen={onOpenGroup} />
              </li>
            ))}
          </ul>
        )}
        {achievements.length === 0 && <p>Aucune exposition disponible.</p>}
      </div>
    </main>
  )
}

function GroupButton({
  group,
  constellation,
  onOpen,
}: {
  group: NavigationGroup
  constellation: boolean
  onOpen(value: string): void
}) {
  const { label, total, prospective, value } = group
  const count = total === 0 ? 'Aucune exposition' : exhibitionCount(total)
  const scenarios = prospective === 1 ? '1 scénario prospectif' : `${prospective} scénarios prospectifs`

  return (
    <button type="button" disabled={total === 0} onClick={() => onOpen(value)}>
      {constellation && <span className="museum-constellation" aria-hidden="true"><i /><i /><i /><i /></span>}
      <span className="museum-map__group-title">{label}</span>
      <span className="museum-map__group-count">{count}</span>
      {prospective > 0 && <span className="museum-nav__status">{scenarios}</span>}
    </button>
  )
}
