import { useMemo, useState } from 'react'
import type { ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { sampleAchievements } from '../app/fixtures'
import { isFilterKind, mapPath, paths, roomPath } from '../app/paths'
import { Gate } from '../scenes/gate/Gate'
import { Discovery } from '../scenes/gate/Discovery'
import { ArchiveMap } from '../scenes/map/ArchiveMap'
import { Room } from '../scenes/room/Room'
import { MuseumDetails } from '../ui/detail/MuseumDetails'
import { groupValues } from './groups'
import { JourneyCosette } from '../cosette/JourneyCosette'
import { Ending } from '../scenes/end/Ending'

function PreviewDiscovery() {
  const navigate = useNavigate()
  const [revealing, setRevealing] = useState(false)
  const openArchives = () => navigate(mapPath('annee'))

  return (
    <>
      <Discovery
        mode="full"
        revealing={revealing}
        onStartRevelation={() => setRevealing(true)}
        onRevealFuture={openArchives}
        onSkip={openArchives}
      />
      <JourneyCosette stage="discovery" />
    </>
  )
}

function PreviewMap() {
  const { filtre } = useParams()
  const navigate = useNavigate()
  if (!isFilterKind(filtre)) return <Navigate to={mapPath('annee')} replace />
  const kind = filtre

  return (
    <>
      <ArchiveMap
        kind={kind}
        mode="full"
        achievements={sampleAchievements}
        onOpenGroup={(value) => navigate(roomPath({ kind, value }))}
      />
      <JourneyCosette stage="map" />
    </>
  )
}

function PreviewRoom() {
  const { filtre, valeur } = useParams()
  const navigate = useNavigate()
  const achievements = useMemo(() => {
    if (!isFilterKind(filtre) || !valeur) return []
    return sampleAchievements.filter((achievement) => groupValues(filtre, achievement).includes(valeur))
  }, [filtre, valeur])

  if (!isFilterKind(filtre) || !valeur) return <Navigate to={mapPath('annee')} replace />
  if (achievements.length === 0) return <Navigate to={mapPath(filtre)} replace />

  return (
    <PreviewRoomContent
      key={roomPath({ kind: filtre, value: valeur })}
      filter={{ kind: filtre, value: valeur }}
      achievements={achievements}
      onBack={() => navigate(mapPath(filtre))}
    />
  )
}

function PreviewRoomContent(props: Readonly<Pick<ComponentProps<typeof Room>, 'filter' | 'achievements' | 'onBack'>>) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [restoredIds, setRestoredIds] = useState<ReadonlySet<string>>(() => new Set())
  const selected = sampleAchievements.find(({ id }) => id === selectedId)

  return (
    <>
      <Room {...props} mode="full" onOpenBook={setSelectedId} />
      <JourneyCosette stage={!selected && restoredIds.size > 0 ? 'restored' : 'room'} />
      {restoredIds.size > 0 && (
        <Link className="museum-nav__action journey-finish" to={paths.end}>Terminer la visite</Link>
      )}
      {selected && (
        <MuseumDetails
          achievement={selected}
          mode="book"
          restored={restoredIds.has(selected.id)}
          onRestore={() => setRestoredIds((alreadyRestored) => new Set(alreadyRestored).add(selected.id))}
          onClose={() => setSelectedId(null)}
          onOpenBook={() => setSelectedId(selected.id)}
          onSelectRelated={setSelectedId}
          relatedCatalogue={sampleAchievements}
        />
      )}
    </>
  )
}

function PreviewEnding() {
  const [returning, setReturning] = useState(true)
  return (
    <>
      <Ending mode="full" returning={returning} onReturnComplete={() => setReturning(false)} />
      <JourneyCosette stage={returning ? 'returning' : 'end'} />
    </>
  )
}

function Preview() {
  const navigate = useNavigate()

  return (
    <Routes>
      <Route path={paths.gate} element={<Gate mode="full" onExplore={() => navigate(paths.discovery)} />} />
      <Route path={paths.discovery} element={<PreviewDiscovery />} />
      <Route path={paths.map} element={<PreviewMap />} />
      <Route path={paths.room} element={<PreviewRoom />} />
      <Route path={paths.end} element={<PreviewEnding />} />
      {/* The website root is the landing page; the preview opens on the portal. */}
      <Route path="*" element={<Navigate to={paths.gate} replace />} />
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <HashRouter><Preview /></HashRouter>,
)
