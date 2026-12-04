import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Landing from './pages/Landing'
import { JourneyCosette } from './cosette/JourneyCosette'

const LogsHome = lazy(() => import('./components/logs-defi/LogsHome'))
const LogsAdmin = lazy(() => import('./components/logs-defi/LogsAdmin'))

const LOGS_API_BASE =
  import.meta.env.VITE_LOGS_API_BASE || 'https://logsdefi.vercel.app/api'

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status">Chargement…</p>}>
        <Routes>
          <Route path="/" element={<><Landing /><JourneyCosette stage="landing" /></>} />
          <Route path="/logs" element={<LogsHome apiBase={LOGS_API_BASE} />} />
          <Route path="/admin" element={<LogsAdmin apiBase={LOGS_API_BASE} homeHref="/logs" />} />
          <Route path="/logs/admin" element={<Navigate to="/admin" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
