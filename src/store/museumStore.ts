import { createStore } from 'zustand/vanilla'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import { renderModes } from '../app/contracts'
import type {
  Achievement,
  DetailMode,
  MuseumFilter,
  MuseumPreferences,
  RenderMode,
} from '../app/contracts'
import { nextPhase } from '../narrative/phases'
import type { NarrativeAction, NarrativePhase } from '../narrative/phases'

export const museumStorageKey = 'amadeus:musee'
export const museumStorageVersion = 1

interface SavedMuseumState {
  restoredIds: readonly string[]
  prefs: MuseumPreferences
}

export interface MuseumState extends SavedMuseumState {
  phase: NarrativePhase
  filter: MuseumFilter | null
  selectedId: string | null
  detailMode: DetailMode | null
  enterGate(): void
  startRevelation(): void
  revealFuture(): void
  returnToPresent(): void
  finishReturn(): void
  visitGate(): void
  visitDiscovery(): void
  visitArchive(filter?: MuseumFilter): void
  visitEnding(): void
  selectAchievement(id: string): void
  openBook(id: string): void
  closeDetail(): void
  restoreMemory(id: string): void
  resetProgress(): void
  setRenderMode(mode: RenderMode): void
}

const defaultPreferences: MuseumPreferences = { renderMode: 'full' }
const closedDetail = { selectedId: null, detailMode: null }

const browserStorage: StateStorage = {
  getItem(key) {
    try {
      return globalThis.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    try {
      globalThis.localStorage.setItem(key, value)
    } catch {
      // The visit can continue in memory when browser storage is unavailable.
    }
  },
  removeItem(key) {
    try {
      globalThis.localStorage.removeItem(key)
    } catch {
      // Storage can be disabled by the browser.
    }
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isRenderMode(value: unknown): value is RenderMode {
  return renderModes.some((mode) => mode === value)
}

function readSavedState(value: unknown, knownIds: ReadonlySet<string>): SavedMuseumState {
  if (!isRecord(value)) return { restoredIds: [], prefs: defaultPreferences }

  const ids = Array.isArray(value.restoredIds) ? value.restoredIds : []
  const mode = isRecord(value.prefs) ? value.prefs.renderMode : undefined

  return {
    restoredIds: [...new Set(ids.filter((id) => typeof id === 'string' && knownIds.has(id)))],
    prefs: isRenderMode(mode) ? { renderMode: mode } : defaultPreferences,
  }
}

export function createMuseumStore(
  catalogue: readonly Pick<Achievement, 'id'>[],
  storage: StateStorage = browserStorage,
) {
  const knownIds = new Set(catalogue.map(({ id }) => id))

  return createStore<MuseumState>()(
    persist(
      (set, get) => {
        function advance(action: NarrativeAction) {
          const phase = get().phase
          const next = nextPhase(phase, action)
          if (next !== phase) set({ phase: next })
        }

        function openDetail(id: string, detailMode: DetailMode) {
          if (knownIds.has(id)) set({ selectedId: id, detailMode })
        }

        return {
          phase: 'unknown',
          filter: null,
          ...closedDetail,
          restoredIds: [],
          prefs: defaultPreferences,
          enterGate: () => advance('enterGate'),
          startRevelation: () => advance('startRevelation'),
          revealFuture: () => advance('revealFuture'),
          returnToPresent() {
            if (get().phase === 'exploration') {
              set({ phase: 'returning', filter: null, ...closedDetail })
            }
          },
          finishReturn: () => advance('finishReturn'),
          visitGate: () => set({ phase: 'unknown', filter: null, ...closedDetail }),
          visitDiscovery() {
            if (get().phase === 'unknown') get().enterGate()
            else if (get().phase !== 'discovery') {
              set({ phase: 'discovery', filter: null, ...closedDetail })
            }
          },
          visitArchive: (filter) =>
            set({ phase: 'exploration', filter: filter ?? null, ...closedDetail }),
          visitEnding() {
            if (get().phase !== 'present') {
              set({ phase: 'returning', filter: null, ...closedDetail })
            }
          },
          selectAchievement: (id) => openDetail(id, 'card'),
          openBook: (id) => openDetail(id, 'book'),
          closeDetail: () => set(closedDetail),
          restoreMemory(id) {
            const { restoredIds } = get()
            if (knownIds.has(id) && !restoredIds.includes(id)) {
              set({ restoredIds: [...restoredIds, id] })
            }
          },
          resetProgress: () => set({ restoredIds: [] }),
          setRenderMode: (mode) => set({ prefs: { renderMode: mode } }),
        }
      },
      {
        name: museumStorageKey,
        version: museumStorageVersion,
        storage: createJSONStorage<SavedMuseumState>(() => storage),
        partialize: ({ restoredIds, prefs }) => ({ restoredIds, prefs }),
        migrate: () => ({ restoredIds: [], prefs: defaultPreferences }),
        merge: (stored, current) => ({ ...current, ...readSavedState(stored, knownIds) }),
      },
    ),
  )
}

export type MuseumStore = ReturnType<typeof createMuseumStore>
