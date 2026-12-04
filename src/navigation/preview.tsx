import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { sampleAchievements } from '../app/fixtures'
import { isFilterKind, mapPath, paths, roomPath } from '../app/paths'
import { Gate } from '../scenes/gate/Gate'
import { Landing } from '../scenes/gate/Landing'
import { Discovery } from '../scenes/gate/Discovery'
import { ArchiveMap } from '../scenes/map/ArchiveMap'
import { navigationGroups } from './groups'
import { NavigationHeading } from './NavigationHeading'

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
  if (!isFilterKind(filtre)) return <Navigate to={mapPath('annee')} replace />
  const group = navigationGroups(filtre, sampleAchievements)
    .find(({ value, total }) => value === valeur && total > 0)

  if (!group) return <Navigate to={mapPath(filtre)} replace />

  return (
    <main className="museum-nav">
      <div className="museum-nav__frame">
        <NavigationHeading title={group.label} />
        <p>Salle de démonstration du lot Navigation.</p>
        <Link to={mapPath(filtre)}>Retour à la carte</Link>
      </div>
    </main>
  )
}

function Preview() {
  const navigate = useNavigate()

  return (
    <Routes>
      <Route path={paths.landing} element={<Landing mode="full" onExplore={() => navigate(paths.discovery)} />} />
      <Route path={paths.gate} element={<Gate mode="full" onExplore={() => navigate(paths.discovery)} />} />
      <Route path={paths.discovery} element={<PreviewDiscovery />} />
      <Route path={paths.map} element={<PreviewMap />} />
      <Route path={paths.room} element={<PreviewRoom />} />
      <Route path="*" element={<Navigate to={paths.landing} replace />} />
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <HashRouter><Preview /></HashRouter>,
)
