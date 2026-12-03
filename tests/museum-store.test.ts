import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { sampleAchievements } from '../src/app/fixtures'
import {
  createMuseumStore,
  museumStorageKey,
  museumStorageVersion,
} from '../src/store/museumStore'
import { progressFor } from '../src/store/progress'

const first = sampleAchievements[0].id
const second = sampleAchievements[1].id

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('museum state', () => {
  test('keeps the visit usable when the browser denies storage access', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'SecurityError')
    })
    const store = createMuseumStore(sampleAchievements)
    store.getState().restoreMemory(first)
    store.getState().setRenderMode('text')
    expect(store.getState()).toMatchObject({
      restoredIds: [first],
      prefs: { renderMode: 'text' },
    })
    expect(() => store.persist.clearStorage()).not.toThrow()
  })

  test('advances through the narrative and keeps the archive accessible by direct visit', () => {
    const store = createMuseumStore(sampleAchievements)
    const state = store.getState()
    const phase = () => store.getState().phase

    state.returnToPresent()
    expect(phase()).toBe('unknown')
    state.enterGate()
    expect(phase()).toBe('discovery')
    state.startRevelation()
    expect(phase()).toBe('revelation')
    state.revealFuture()
    expect(phase()).toBe('exploration')
    state.returnToPresent()
    expect(phase()).toBe('returning')
    state.finishReturn()
    expect(phase()).toBe('present')

    state.visitGate()
    const filter = { kind: 'pays', value: 'FR' } as const
    state.visitArchive(filter)
    expect(store.getState()).toMatchObject({ phase: 'exploration', filter })
    state.selectAchievement(first)
    state.visitDiscovery()
    expect(store.getState()).toMatchObject({
      phase: 'discovery',
      filter: null,
      selectedId: null,
      detailMode: null,
    })
  })

  test('restores each known ID once and persists only preferences and memories', () => {
    const store = createMuseumStore(sampleAchievements)
    const state = store.getState()
    state.visitArchive({ kind: 'annee', value: '2012' })
    state.selectAchievement(first)
    state.openBook('unknown')
    expect(store.getState().detailMode).toBe('card')
    state.openBook(first)
    expect(store.getState().detailMode).toBe('book')
    state.restoreMemory(first)
    state.restoreMemory(first)
    state.restoreMemory('unknown')
    state.setRenderMode('light')

    expect(JSON.parse(localStorage.getItem(museumStorageKey)!)).toEqual({
      version: museumStorageVersion,
      state: { restoredIds: [first], prefs: { renderMode: 'light' } },
    })
    const reloaded = createMuseumStore(sampleAchievements)
    expect(reloaded.getState()).toMatchObject({
      restoredIds: [first],
      prefs: { renderMode: 'light' },
      phase: 'unknown',
      filter: null,
      selectedId: null,
      detailMode: null,
    })
    reloaded.getState().resetProgress()
    expect(createMuseumStore(sampleAchievements).getState()).toMatchObject({
      restoredIds: [],
      prefs: { renderMode: 'light' },
    })
  })

  test('recovers from malformed data and sanitizes invalid saved values', () => {
    localStorage.setItem(museumStorageKey, '{')
    expect(createMuseumStore(sampleAchievements).getState().restoredIds).toEqual([])

    localStorage.setItem(museumStorageKey, JSON.stringify({
      version: museumStorageVersion,
      state: {
        restoredIds: [first, first, 'removed', 2],
        prefs: { renderMode: 'broken' },
      },
    }))
    expect(createMuseumStore(sampleAchievements).getState()).toMatchObject({
      restoredIds: [first],
      prefs: { renderMode: 'full' },
    })

    localStorage.setItem(museumStorageKey, JSON.stringify({
      version: museumStorageVersion + 1,
      state: { restoredIds: [first], prefs: { renderMode: 'text' } },
    }))
    expect(createMuseumStore(sampleAchievements).getState()).toMatchObject({
      restoredIds: [],
      prefs: { renderMode: 'full' },
    })
  })
})

test('computes group and global progress over distinct IDs and handles empty groups', () => {
  expect(progressFor([first, first, second], [first, first, 'elsewhere'])).toEqual({
    restored: 1,
    total: 2,
    percent: 50,
  })
  expect(progressFor([], [first])).toEqual({ restored: 0, total: 0, percent: 0 })
  expect(progressFor(sampleAchievements.map(({ id }) => id), [first]).total).toBe(6)
})
