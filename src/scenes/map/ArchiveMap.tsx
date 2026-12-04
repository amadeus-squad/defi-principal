import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentProps, KeyboardEvent } from 'react'
import { NavLink } from 'react-router-dom'
import type { FilterKind } from '../../app/contracts'
import { mapPath } from '../../app/paths'
import type { MuseumScreens } from '../../app/screens'
import { exhibitionCount } from '../../i18n/fr/interface'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { navigationGroups } from '../../navigation/groups'
import type { NavigationGroup } from '../../navigation/groups'
import type { MapExhibit, MountedMap } from './futuristicMapScene'
import './map.css'
import { withCoffee } from '../../loading/withCoffee'

const mapNames: Record<FilterKind, string> = {
  annee: 'Temps',
  pays: 'Monde',
  categorie: 'Domaines',
}

/** Only the time map is offered for now; the world and theme maps stay reachable by URL. */
const tabs: readonly FilterKind[] = ['annee']

const mapTitles: Record<FilterKind, string> = {
  annee: 'Chronologie',
  pays: 'Carte du monde',
  categorie: 'Constellations thématiques',
}

const hints: Record<FilterKind, string> = {
  annee: 'Faites défiler ou choisissez une année',
  pays: 'Faites tourner le globe ou choisissez un pays',
  categorie: 'Choisissez une constellation',
}

const PRESENT = 2026
const ARROW_STEPS: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

const loadScene = () => withCoffee(import('./futuristicMapScene'), 'map')

function scenarios(count: number) {
  return count === 1 ? '1 scénario prospectif' : `${count} scénarios prospectifs`
}

function belongsTo(kind: FilterKind, exhibit: MapExhibit, value: string) {
  if (kind === 'annee') return String(exhibit.year) === value
  if (kind === 'pays') return exhibit.countries.includes(value)
  return exhibit.category === value
}

export function ArchiveMap({
  kind,
  mode,
  achievements,
  onOpenGroup,
}: ComponentProps<MuseumScreens['Map']>) {
  const groups = useMemo(() => navigationGroups(kind, achievements), [kind, achievements])
  const exhibits = useMemo<MapExhibit[]>(() => achievements.map(({ id, title, year, countries, category, kind: status }) => ({
    id,
    title,
    year,
    countries,
    category,
    prospective: status === 'prospective',
  })), [achievements])
  const open = groups.filter(({ total }) => total > 0)
  const [picked, setPicked] = useState<string | null>(null)
  const selected = open.find(({ value }) => value === picked) ?? open[0]
  const stage = useRef<HTMLDivElement>(null)
  const scene = useRef<MountedMap>(undefined)
  const shown = useRef(selected?.value)
  const list = useRef<HTMLUListElement>(null)
  shown.current = selected?.value

  useEffect(() => {
    const host = stage.current
    if (!host || typeof WebGL2RenderingContext === 'undefined') return

    let active = true
    void loadScene().then(({ mountFuturisticMap }) => {
      if (!active) return
      scene.current = mountFuturisticMap(host, { kind, groups, exhibits, onPick: setPicked })
      if (shown.current) scene.current?.select(shown.current)
    }).catch(() => {
      // Without WebGL the lists below remain the whole map.
    })

    return () => {
      active = false
      scene.current?.dispose()
      scene.current = undefined
    }
  }, [kind, groups, exhibits])

  useEffect(() => {
    if (selected) scene.current?.select(selected.value)
  }, [selected])

  function step(delta: number) {
    const index = open.findIndex(({ value }) => value === selected?.value)
    const next = open[(index + delta + open.length) % open.length]
    setPicked(next.value)
    return next.value
  }

  function onListKey(event: KeyboardEvent<HTMLUListElement>) {
    const delta = ARROW_STEPS[event.key]
    if (!delta || open.length === 0) return
    event.preventDefault()
    const value = step(delta)
    list.current?.querySelector<HTMLButtonElement>(`button[data-value="${value}"]`)?.focus()
  }

  const items = selected ? exhibits.filter((exhibit) => belongsTo(kind, exhibit, selected.value)) : []

  return (
    <main className="fmap" data-mode={mode} data-kind={kind}>
      {mode === 'full' && (
        <>
          <div className="fmap__cone" aria-hidden="true" />
          <div className="fmap__glow" aria-hidden="true" />
          <div ref={stage} className="fmap__stage" aria-hidden="true" />
        </>
      )}

      <header className="fmap__header">
        <div>
          <p className="fmap__meta">Archives de l’humanité · 2006–2046</p>
          <NavigationHeading title={mapTitles[kind]} className="fmap__title" />
          <div className="fmap__bar" aria-hidden="true">
            {exhibits.map(({ id, prospective }) => <i key={id} className={prospective ? '' : 'on'} />)}
          </div>
        </div>
        <nav className="fmap__tabs" aria-label="Explorer les archives">
          {tabs.map((filter) => (
            <NavLink key={filter} to={mapPath(filter)} end>{mapNames[filter]}</NavLink>
          ))}
        </nav>
        <span className="fmap__ret">Musée Amadeus</span>
      </header>

      {selected && (
        <section className={kind === 'annee' ? 'fmap__panel left' : 'fmap__panel'} aria-labelledby="fmap-room">
          <p className="fmap__tag">
            ● {exhibitionCount(selected.total)}
            {selected.prospective > 0 && ` · ${scenarios(selected.prospective)}`}
          </p>
          <h2 id="fmap-room" className="fmap__ttl">{selected.label}</h2>
          <ul className="fmap__lst">
            {items.map(({ id, title, year, prospective }) => (
              <li key={id} className={prospective ? 'p' : ''}>
                {title} ({year}){prospective && ' · prospectif'}
              </li>
            ))}
          </ul>
          <button type="button" className="fmap__enter" onClick={() => onOpenGroup(selected.value)}>
            Entrer dans la salle {selected.label} <span aria-hidden="true">↗</span>
          </button>
        </section>
      )}

      <nav className="fmap__nav" aria-label="Salles">
        {kind === 'annee' && <YearRuler groups={groups} selected={selected?.value} />}
        {/* Arrow keys move the selection along the list, like the previous and next buttons. */}
        <ul ref={list} className="fmap__items" onKeyDown={onListKey}>
          {groups.map((group) => (
            <li key={group.value}>
              <GroupButton group={group} pressed={group === selected} onSelect={setPicked} />
            </li>
          ))}
        </ul>
        {open.length > 1 && (
          <div className="fmap__ctl">
            <button type="button" onClick={() => step(-1)}><span aria-hidden="true">←</span> Précédent</button>
            <span>{hints[kind]}</span>
            <button type="button" onClick={() => step(1)}>Suivant <span aria-hidden="true">→</span></button>
          </div>
        )}
      </nav>
      {achievements.length === 0 && <p className="fmap__empty">Aucune exposition disponible.</p>}
    </main>
  )
}

function YearRuler({ groups, selected }: Readonly<{ groups: readonly NavigationGroup[]; selected?: string }>) {
  const years = new Set(groups.map(({ value }) => value))
  const ticks = []
  for (let year = 2006; year <= 2046; year++) {
    const classes = ['fmap__tk']
    if (years.has(String(year))) classes.push('pop')
    if (year > PRESENT) classes.push('pro')
    if (year === PRESENT) classes.push('now')
    if (String(year) === selected) classes.push('on')
    ticks.push(<i key={year} className={classes.join(' ')} />)
  }
  return <div className="fmap__ruler" aria-hidden="true">{ticks}</div>
}

function GroupButton({
  group,
  pressed,
  onSelect,
}: Readonly<{
  group: NavigationGroup
  pressed: boolean
  onSelect(value: string): void
}>) {
  const { label, total, prospective, value } = group
  const count = total === 0 ? 'Aucune exposition' : exhibitionCount(total)

  return (
    <button
      type="button"
      className={prospective > 0 && prospective === total ? 'fmap__it p' : 'fmap__it'}
      data-value={value}
      aria-pressed={pressed}
      disabled={total === 0}
      onClick={() => onSelect(value)}
    >
      <span className="fmap__it-label">{label}</span>
      <span className="fmap__it-count">{count}</span>
      {prospective > 0 && <span className="fmap__it-status">{scenarios(prospective)}</span>}
    </button>
  )
}
