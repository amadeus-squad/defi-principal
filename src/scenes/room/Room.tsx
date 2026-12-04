import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentProps } from 'react'
import type { MuseumScreens } from '../../app/screens'
import { NavigationHeading } from '../../navigation/NavigationHeading'
import { navigationGroups } from '../../navigation/groups'
import { categoryLabels, countryName, interfaceLabels as labels } from '../../i18n/fr/interface'
import { Book, type BookItem } from '../book/Book'
import type { MountedSphereRoom, RoomItem } from './sphereRoom'
import './room.css'
import { withCoffee } from '../../loading/withCoffee'

const loadRoom = () => withCoffee(import('./sphereRoom'), 'room')

export function Room({
  filter,
  achievements,
  mode,
  onBack,
  onSelect,
  onOpenBook,
}: Readonly<Omit<ComponentProps<MuseumScreens['Room']>, 'onSelect'> & { onSelect?: (id: string) => void }>) {
  const title = useMemo(
    () => navigationGroups(filter.kind, achievements).find(({ value }) => value === filter.value)?.label ?? filter.value,
    [filter.kind, filter.value, achievements],
  )
  const [bookItem, setBookItem] = useState<BookItem | null>(null)
  const recordAction = 'Lire le livre'
  const items = useMemo(() => achievements.map((item): RoomItem => {
    const prospective = item.kind === 'prospective'
    return {
      id: item.id,
      year: String(item.year),
      kind: item.kind,
      label: prospective ? labels.prospective : labels.historical,
      extra: item.lepine ? labels.lepine : undefined,
      title: item.title,
      popupTag: prospective ? `${labels.prospective} (non vérifié)` : labels.historical,
      countries: item.countries.map(countryName).join(' · '),
      domain: categoryLabels[item.category],
      summary: item.summary,
      impact: item.story.humanImpact,
      cta: recordAction,
      status: prospective ? 'Prospectif' : 'Archivé',
      image: item.image.src,
    }
  }), [achievements])
  const openRecord = (id: string) => {
    const a = achievements.find((item) => item.id === id)
    if (!a) return
    setBookItem({
      title: a.title,
      year: a.year,
      kind: a.kind,
      summary: a.summary,
      impact: a.story.humanImpact,
      countries: a.countries.map(countryName).join(' · '),
      domain: categoryLabels[a.category],
      image: a.image.src,
      detailImage: a.image.detailSrc,
    })
  }
  const select = useRef(openRecord)
  useEffect(() => { select.current = openRecord }, [openRecord])
  const canSelect = true
  const stage = useRef<HTMLDivElement>(null)
  const room = useRef<MountedSphereRoom>(undefined)
  const [live, setLive] = useState(false)
  const [freeView, setFreeView] = useState(false)

  useEffect(() => {
    const host = stage.current
    if (!host || mode === 'text' || typeof WebGL2RenderingContext === 'undefined') return

    let active = true
    void loadRoom().then(({ mountSphereRoom }) => {
      if (!active) return
      room.current = mountSphereRoom(host, {
        interactive: mode === 'full',
        items,
        onSelect: canSelect ? (id) => select.current?.(id) : undefined,
      })
      setLive(room.current !== undefined)
    }).catch(() => {
      // Without WebGL the room keeps its name and its way back.
    })

    return () => {
      active = false
      room.current?.dispose()
      room.current = undefined
      setLive(false)
      setFreeView(false)
    }
  }, [mode, items, canSelect])

  function toggleView() {
    const next = !freeView
    room.current?.setFreeView(next)
    setFreeView(next)
  }

  return (
    <main className="museum-room" data-mode={mode}>
      <div ref={stage} className="museum-room__stage" />
      <NavigationHeading title={title} className="museum-room__title" />
      <button type="button" className="museum-room__back" onClick={onBack}>
        <span aria-hidden="true">← </span>{labels.backToMap}
      </button>
      {!live && (
        <ul className="museum-room__fallback">
          {achievements.map(({ id, title, summary }) => (
            <li key={id}>
              <h2>{openRecord ? <button type="button" onClick={() => openRecord(id)}>{title}</button> : title}</h2>
              <p>{summary}</p>
            </li>
          ))}
        </ul>
      )}
      {live && mode === 'full' && (
        <button type="button" className="museum-room__view" aria-pressed={freeView} onClick={toggleView}>
          Vue libre
        </button>
      )}
      {bookItem && <Book item={bookItem} onClose={() => setBookItem(null)} />}
    </main>
  )
}
