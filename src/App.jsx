import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import LogsErrorBoundary from './components/logs-defi/ErrorBoundary'
import { LogsDefiProvider } from './components/logs-defi/ui'
import Landing from './pages/Landing'

const LogsHome = lazy(() => import('./components/logs-defi/LogsHome'))
const LogsAdmin = lazy(() => import('./components/logs-defi/LogsAdmin'))

const LOGS_API_BASE =
  import.meta.env.VITE_LOGS_API_BASE || 'https://logsdefi.vercel.app/api'

export default function App() {
  return (
    <LogsDefiProvider
      apiBase={LOGS_API_BASE}
      adminHref="/admin"
      homeHref="/"
      installHandlers
    >
      <LogsErrorBoundary name="app" apiBase={LOGS_API_BASE} fullPage>
        <BrowserRouter>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Landing onEnter="/src/navigation/preview.html#/" />} />
              <Route path="/logs" element={<LogsHome />} />
              <Route path="/admin" element={<LogsAdmin homeHref="/logs" />} />
              <Route path="/logs/admin" element={<LogsAdmin homeHref="/logs" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </LogsErrorBoundary>
    </LogsDefiProvider>
  )
}
