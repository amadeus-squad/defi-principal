import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { sampleAchievements } from '../src/app/fixtures'
import { isFilterKind } from '../src/app/paths'
import { Discovery } from '../src/scenes/gate/Discovery'
import { Gate } from '../src/scenes/gate/Gate'
import { gateEntry } from '../src/scenes/gate/gateEntry'
import { ArchiveMap } from '../src/scenes/map/ArchiveMap'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function button(label: string) {
  const element = [...host.querySelectorAll('button')].find((node) =>
    node.getAttribute('aria-label') === label || node.textContent?.trim().startsWith(label),
  )
  expect(element, label).toBeDefined()
  return element!
}

test('the entrance names no year or team and starts exploration on request', async () => {
  vi.useFakeTimers()
  const explore = vi.fn()
  await act(() => root.render(<Gate mode="full" onExplore={explore} />))

  expect(host.querySelector('h1')?.textContent).toBe('Où suis-je ?')
  expect(host.textContent).not.toMatch(/2046|2026|Amadeus/)
  const enter = button('Explorer')
  await act(() => enter.click())
  expect(enter.disabled).toBe(true)
  await act(() => {
    enter.click()
    vi.advanceTimersByTime(gateEntry.fadeDelayMs + gateEntry.fadeMs - 1)
  })
  expect(explore).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTime(1))
  expect(explore).toHaveBeenCalledOnce()
})

test('leaving the gate cancels its pending navigation', async () => {
  vi.useFakeTimers()
  const explore = vi.fn()
  await act(() => root.render(<Gate mode="text" onExplore={explore} />))
  await act(() => button('Explorer').click())
  await act(() => root.render(null))
  await act(() => vi.runAllTimers())
  expect(explore).not.toHaveBeenCalled()
})

test('discovery reveals 2046 on entry and opens archives on request', async () => {
  const start = vi.fn()
  const reveal = vi.fn()

  function Intro() {
    const [revealing, setRevealing] = useState(false)
    return (
      <Discovery
        mode="light"
        revealing={revealing}
        onStartRevelation={() => { start(); setRevealing(true) }}
        onRevealFuture={reveal}
        onSkip={vi.fn()}
      />
    )
  }

  await act(() => root.render(<Intro />))
  expect(start).toHaveBeenCalledOnce()
  expect(document.activeElement?.textContent).toBe('2046')
  expect(host.querySelectorAll('.museum-discovery__actions button')).toHaveLength(1)
  await act(() => button('Accéder aux archives').click())
  expect(reveal).toHaveBeenCalledOnce()
})

test('all three archive views send the appropriate catalogue key and exclude empty groups', async () => {
  const open = vi.fn()

  function Archive() {
    const { filtre } = useParams()
    if (!isFilterKind(filtre)) return null
    return (
      <ArchiveMap
        kind={filtre}
        mode="full"
        achievements={sampleAchievements}
        onOpenGroup={(value) => open(filtre, value)}
      />
    )
  }

  async function visit(path: string) {
    await act(() => root.render(
      <MemoryRouter key={path} initialEntries={[path]}>
        <Routes><Route path="/carte/:filtre" element={<Archive />} /></Routes>
      </MemoryRouter>,
    ))
  }

  async function enter(label: string) {
    await act(() => button(label).click())
    expect(button(label).getAttribute('aria-pressed')).toBe('true')
    await act(() => button(`Entrer dans la salle ${label}`).click())
  }

  await visit('/carte/annee')
  expect(host.querySelector('h1')?.textContent).toBe('Chronologie')
  // Only the time map is offered as a tab.
  const tabs = [...host.querySelectorAll('nav a')]
  expect(tabs.map((link) => link.textContent)).toEqual(['Temps'])
  expect(tabs[0].getAttribute('aria-current')).toBe('page')
  expect(host.textContent).toContain('2046')
  expect(button('2040').textContent).toContain('1 scénario prospectif')
  await enter('2012')

  await visit('/carte/pays')
  expect(host.querySelector('h1')?.textContent).toBe('Carte du monde')
  expect(button('France').textContent).toContain('2 expositions')
  expect(button('Belgique').textContent).toContain('2 expositions')
  await enter('France')

  await visit('/carte/categorie')
  expect(button('Numérique et IA').disabled).toBe(true)
  await act(() => button('Numérique et IA').click())
  await enter('Santé')

  expect(open.mock.calls).toEqual([
    ['annee', '2012'],
    ['pays', 'FR'],
    ['categorie', 'sante'],
  ])
})

test('countries remain selectable in text mode without the visual map', async () => {
  const open = vi.fn()
  await act(() => root.render(
    <MemoryRouter initialEntries={['/carte/pays']}>
      <ArchiveMap kind="pays" mode="text" achievements={sampleAchievements} onOpenGroup={open} />
    </MemoryRouter>,
  ))

  expect(host.querySelector('.fmap__stage')).toBeNull()
  await act(() => button('Belgique').click())
  await act(() => button('Entrer dans la salle Belgique').click())
  expect(open).toHaveBeenCalledWith('BE')
})
