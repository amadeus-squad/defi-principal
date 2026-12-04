import { useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { Landing } from './scenes/gate/Landing.tsx'
import { Gate } from './scenes/gate/Gate.tsx'
import { Discovery } from './scenes/gate/Discovery.tsx'
import { paths } from './app/paths.ts'

function LandingPage() {
  const navigate = useNavigate()
  return <Landing mode="full" onExplore={() => navigate(paths.discovery)} />
}

function GatePage() {
  const navigate = useNavigate()
  return <Gate mode="full" onExplore={() => navigate(paths.discovery)} />
}

function DiscoveryPage() {
  const navigate = useNavigate()
  const [revealing, setRevealing] = useState(false)
  const openArchives = () => navigate(paths.gate)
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

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path={paths.landing} element={<LandingPage />} />
        <Route path={paths.gate} element={<GatePage />} />
        <Route path={paths.discovery} element={<DiscoveryPage />} />
        <Route path="*" element={<Navigate to={paths.landing} replace />} />
      </Routes>
    </HashRouter>
  )
}
