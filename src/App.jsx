import { useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Landing } from './scenes/gate/Landing.tsx'
import { Gate } from './scenes/gate/Gate.tsx'
import { Discovery } from './scenes/gate/Discovery.tsx'
import { ArchiveMap } from './scenes/map/ArchiveMap.tsx'
import { sampleAchievements } from './app/fixtures.ts'
import { isFilterKind, mapPath, paths, roomPath } from './app/paths.ts'

function LandingPage() {
  const navigate = useNavigate()
  return <Landing mode="full" onExplore={() => navigate(paths.gate)} />
}

function GatePage() {
  const navigate = useNavigate()
  return <Gate mode="full" onExplore={() => navigate(paths.discovery)} />
}

function DiscoveryPage() {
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

function MapPage() {
  const { filtre } = useParams()
  const navigate = useNavigate()
  if (!isFilterKind(filtre)) return <Navigate to={mapPath('annee')} replace />
  return (
    <ArchiveMap
      kind={filtre}
      mode="full"
      achievements={sampleAchievements}
      onOpenGroup={(value) => navigate(roomPath({ kind: filtre, value }))}
    />
  )
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path={paths.landing} element={<LandingPage />} />
        <Route path={paths.gate} element={<GatePage />} />
        <Route path={paths.discovery} element={<DiscoveryPage />} />
        <Route path={paths.map} element={<MapPage />} />
        <Route path="*" element={<Navigate to={paths.landing} replace />} />
      </Routes>
    </HashRouter>
  )
}
