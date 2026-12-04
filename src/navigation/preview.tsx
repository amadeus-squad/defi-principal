import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { sampleAchievements } from '../app/fixtures'
import { isFilterKind, mapPath, paths, roomPath } from '../app/paths'
import { Gate } from '../scenes/gate/Gate'
import { Discovery } from '../scenes/gate/Discovery'
import { ArchiveMap } from '../scenes/map/ArchiveMap'
import { Room } from '../scenes/room/Room'
import { navigationGroups } from './groups'

function PreviewDiscovery() {
  const navigate = useNavigate()
  const [revealing, setRevealing] = useState(false)
  const openArchives = () => navigate(mapPath('annee'))

  return (
    <Discovery
      mode="full"
      revealing={revealing}
      onStartRevelation={() => setRevealing(true)}
      onRevealFuture={openArchives}
      onSkip={openArchives}
    />
  )
}

function PreviewMap() {
  const { filtre } = useParams()
  const navigate = useNavigate()
  if (!isFilterKind(filtre)) return <Navigate to={mapPath('annee')} replace />
  const kind = filtre

  return (
    <ArchiveMap
      kind={kind}
      mode="full"
      achievements={sampleAchievements}
      onOpenGroup={(value) => navigate(roomPath({ kind, value }))}
    />
  )
}

function PreviewRoom() {
  const { filtre, valeur } = useParams()
  const navigate = useNavigate()
  if (!isFilterKind(filtre) || !valeur) return <Navigate to={mapPath('annee')} replace />
  const filter = { kind: filtre, value: valeur }
  const group = navigationGroups(filtre, sampleAchievements)
    .find(({ value, total }) => value === valeur && total > 0)
  if (!group) return <Navigate to={mapPath(filtre)} replace />

  return (
    <Room
      filter={filter}
      achievements={sampleAchievements}
      mode="full"
      onSelect={() => {}}
      onBack={() => navigate(mapPath(filtre))}
    />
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
      {/* The website root is the landing page; the preview opens on the portal. */}
      <Route path="*" element={<Navigate to={paths.gate} replace />} />
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <HashRouter><Preview /></HashRouter>,
)
