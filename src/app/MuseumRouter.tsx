import { useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useStore } from 'zustand'
import { isFilterKind, mapPath, paths, roomPath } from './paths'
import type { MuseumCatalogue, MuseumScreens } from './screens'
import type { MuseumStore } from '../store/museumStore'
import { progressFor } from '../store/progress'

interface MuseumRouterProps {
  catalogue: MuseumCatalogue
  screens: MuseumScreens
  store: MuseumStore
}

const defaultMap = mapPath('annee')
const endingHistoryState = { amadeusReturn: true }

export function MuseumRouter(props: MuseumRouterProps) {
  return (
    <>
      <Routes>
        <Route path={paths.landing} element={<LandingRoute {...props} />} />
        <Route path={paths.gate} element={<GateRoute {...props} />} />
        <Route path={paths.discovery} element={<DiscoveryRoute {...props} />} />
        <Route path={paths.map} element={<MapRoute {...props} />} />
        <Route path={paths.room} element={<RoomRoute {...props} />} />
        <Route path={paths.end} element={<EndingRoute {...props} />} />
        <Route path={paths.list} element={<ListRoute {...props} />} />
        <Route path="*" element={<Navigate to={paths.landing} replace />} />
      </Routes>
      <MuseumChrome {...props} />
    </>
  )
}

function LandingRoute({ screens: { Landing }, store }: MuseumRouterProps) {
  const navigate = useNavigate()
  const mode = useStore(store, ({ prefs }) => prefs.renderMode)
  useLayoutEffect(() => store.getState().visitGate(), [store])

  // The landing page introduces the museum; its call to action opens the portal.
  return <Landing mode={mode} onExplore={() => navigate(paths.gate)} />
}

function GateRoute({ screens: { Gate }, store }: MuseumRouterProps) {
  const navigate = useNavigate()
  const mode = useStore(store, ({ prefs }) => prefs.renderMode)
  useLayoutEffect(() => store.getState().visitGate(), [store])

  return <Gate mode={mode} onExplore={() => navigate(paths.discovery)} />
}

function DiscoveryRoute({ screens: { Discovery }, store }: MuseumRouterProps) {
  const navigate = useNavigate()
  const revealing = useStore(store, ({ phase }) => phase === 'revelation')
  const mode = useStore(store, ({ prefs }) => prefs.renderMode)
  useLayoutEffect(() => store.getState().visitDiscovery(), [store])

  function revealFuture() {
    store.getState().revealFuture()
    void navigate(defaultMap)
  }

  return (
    <Discovery
      mode={mode}
      revealing={revealing}
      onStartRevelation={store.getState().startRevelation}
      onRevealFuture={revealFuture}
      onSkip={revealFuture}
    />
  )
}

function MapRoute({ catalogue, screens: { Map: MapScreen }, store }: MuseumRouterProps) {
  const navigate = useNavigate()
  const { filtre } = useParams()
  const mode = useStore(store, ({ prefs }) => prefs.renderMode)

  useLayoutEffect(() => {
    if (isFilterKind(filtre)) store.getState().visitArchive()
  }, [store, filtre])

  if (!isFilterKind(filtre)) return <Navigate to={defaultMap} replace />
  const kind = filtre

  return (
    <MapScreen
      mode={mode}
      kind={kind}
      achievements={catalogue.achievements}
      onOpenGroup={(value) => {
        const filter = { kind, value }
        if (value && catalogue.getGroup(filter).length > 0) void navigate(roomPath(filter))
      }}
    />
  )
}

function RoomRoute({ catalogue, screens: { Room, List }, store }: MuseumRouterProps) {
  const navigate = useNavigate()
  const { filtre, valeur } = useParams()
  const mode = useStore(store, ({ prefs }) => prefs.renderMode)
  const kind = isFilterKind(filtre) ? filtre : undefined
  const filter = kind && valeur ? { kind, value: valeur } : null
  const achievements = filter ? catalogue.getGroup(filter) : []
  const hasGroup = achievements.length > 0

  useLayoutEffect(() => {
    if (kind && valeur && hasGroup) store.getState().visitArchive({ kind, value: valeur })
  }, [store, kind, valeur, hasGroup])

  if (!filter || !hasGroup) {
    return <Navigate to={kind ? mapPath(kind) : defaultMap} replace />
  }

  const onSelect = store.getState().selectAchievement
  const onBack = () => navigate(mapPath(filter.kind))
  if (mode === 'text') {
    return <List achievements={achievements} onSelect={onSelect} onBack={onBack} />
  }

  return (
    <Room
      filter={filter}
      achievements={achievements}
      mode={mode}
      onSelect={onSelect}
      onOpenBook={store.getState().openBook}
      onBack={onBack}
    />
  )
}

function ListRoute({ catalogue, screens: { List }, store }: MuseumRouterProps) {
  useLayoutEffect(() => store.getState().visitArchive(), [store])

  return (
    <List achievements={catalogue.achievements} onSelect={store.getState().selectAchievement} />
  )
}

function EndingRoute({ screens: { Ending }, store }: MuseumRouterProps) {
  const { state } = useLocation()
  const phase = useStore(store, ({ phase }) => phase)
  const mode = useStore(store, ({ prefs }) => prefs.renderMode)
  const allowed =
    state?.amadeusReturn === true || phase === 'returning' || phase === 'present'

  useLayoutEffect(() => {
    if (allowed) store.getState().visitEnding()
  }, [store, allowed])

  if (!allowed) return <Navigate to={defaultMap} replace />

  return (
    <Ending
      mode={mode}
      returning={phase !== 'present'}
      onReturnComplete={store.getState().finishReturn}
    />
  )
}

function MuseumChrome({ catalogue, screens: { Controls, Details }, store }: MuseumRouterProps) {
  const navigate = useNavigate()
  const state = useStore(store)
  const achievement = catalogue.achievements.find(({ id }) => id === state.selectedId)
  const canReturn = state.phase === 'exploration'
  const room = state.filter ? catalogue.getGroup(state.filter) : null

  function returnToPresent() {
    if (store.getState().phase !== 'exploration') return
    store.getState().returnToPresent()
    void navigate(paths.end, { state: endingHistoryState })
  }

  function resetProgress() {
    if (window.confirm('Effacer tous les souvenirs restaurés ?')) state.resetProgress()
  }

  return (
    <>
      {Controls && (
        <Controls
          mode={state.prefs.renderMode}
          progress={progressFor(catalogue.achievements.map(({ id }) => id), state.restoredIds)}
          roomProgress={room ? progressFor(room.map(({ id }) => id), state.restoredIds) : null}
          canReturn={canReturn}
          onModeChange={state.setRenderMode}
          onReturn={returnToPresent}
          onResetProgress={resetProgress}
        />
      )}
      {Details && achievement && state.detailMode && (
        <Details
          achievement={achievement}
          mode={state.detailMode}
          restored={state.restoredIds.includes(achievement.id)}
          onOpenBook={() => state.openBook(achievement.id)}
          onClose={state.closeDetail}
          onRestore={() => state.restoreMemory(achievement.id)}
          onSelectRelated={state.selectAchievement}
        />
      )}
    </>
  )
}
