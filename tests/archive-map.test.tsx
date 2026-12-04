import { act } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { FilterKind, RenderMode } from '../src/app/contracts'
import { sampleAchievements } from '../src/app/fixtures'
import { ArchiveMap } from '../src/scenes/map/ArchiveMap'
import type { MapSceneOptions } from '../src/scenes/map/futuristicMapScene'

const map = vi.hoisted(() => ({
  select: vi.fn(),
  dispose: vi.fn(),
  mountFuturisticMap: vi.fn(),
}))

vi.mock('../src/scenes/map/futuristicMapScene', () => ({ mountFuturisticMap: map.mountFuturisticMap }))

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebGL2RenderingContext', class {})
  map.mountFuturisticMap.mockImplementation(() => ({ select: map.select, dispose: map.dispose }))
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

async function render(kind: FilterKind, mode: RenderMode = 'full', onOpenGroup = vi.fn(), achievements = sampleAchievements) {
  await act(() => root.render(
    <MemoryRouter>
      <ArchiveMap kind={kind} mode={mode} achievements={achievements} onOpenGroup={onOpenGroup} />
    </MemoryRouter>,
  ))
  // Let the lazily loaded scene module resolve.
  await act(async () => {})
  return onOpenGroup
}

function item(label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('.fmap__it')].find((node) => node.textContent?.startsWith(label))
  expect(button, label).toBeDefined()
  return button!
}

function pressed() {
  return [...host.querySelectorAll('.fmap__it[aria-pressed="true"]')].map((node) => node.querySelector('.fmap__it-label')?.textContent)
}

function sceneOptions(): MapSceneOptions {
  return map.mountFuturisticMap.mock.calls.at(-1)![1]
}

test('the full map mounts the scene with the catalogue groups and shows the first room', async () => {
  const open = await render('annee')

  expect(map.mountFuturisticMap).toHaveBeenCalledOnce()
  const [stage, options] = map.mountFuturisticMap.mock.calls[0]
  expect(stage).toBe(host.querySelector('.fmap__stage'))
  expect(stage.getAttribute('aria-hidden')).toBe('true')
  expect(options.kind).toBe('annee')
  expect(options.groups.map(({ value }: { value: string }) => value)).toEqual(['2012', '2018', '2021', '2024', '2040'])
  expect(options.exhibits[5]).toEqual({
    id: 'navette-cotiere',
    title: 'Navette côtière autonome',
    year: 2040,
    countries: ['PT'],
    category: 'transports',
    prospective: true,
  })
  expect(map.select).toHaveBeenLastCalledWith('2012')

  expect(host.querySelector('h1')?.textContent).toBe('Chronologie')
  expect(host.querySelector('.fmap__panel')?.classList.contains('left')).toBe(true)
  expect(host.querySelector('#fmap-room')?.textContent).toBe('2012')
  expect(host.querySelector('.fmap__tag')?.textContent).toBe('● 2 expositions')
  expect([...host.querySelectorAll('.fmap__lst li')].map((node) => node.textContent)).toEqual(['Atelier de l’eau (2012)', 'Classe mobile (2012)'])
  expect(pressed()).toEqual(['2012'])
  expect(host.querySelectorAll('.fmap__bar i')).toHaveLength(6)
  expect(host.querySelectorAll('.fmap__bar i.on')).toHaveLength(5)

  await act(() => host.querySelector<HTMLButtonElement>('.fmap__enter')!.click())
  expect(open).toHaveBeenCalledWith('2012')
})

test('picking a room in the list or on the scene selects it everywhere', async () => {
  await render('annee')

  await act(() => item('2040').click())
  expect(pressed()).toEqual(['2040'])
  expect(map.select).toHaveBeenLastCalledWith('2040')
  expect(host.querySelector('.fmap__tag')?.textContent).toBe('● 1 exposition · 1 scénario prospectif')
  expect(host.querySelector('.fmap__lst li')?.textContent).toBe('Navette côtière autonome (2040) · prospectif')
  expect(host.querySelector('.fmap__lst li')?.className).toBe('p')
  expect(item('2040').className).toBe('fmap__it p')
  expect(host.querySelector('.fmap__tk.on')).toBe(host.querySelectorAll('.fmap__tk')[34])

  await act(() => sceneOptions().onPick('2021'))
  expect(pressed()).toEqual(['2021'])
  expect(host.querySelector('#fmap-room')?.textContent).toBe('2021')
})

test('the year ruler marks the catalogue years, the present and the future', async () => {
  await render('annee')
  const ticks = [...host.querySelectorAll('.fmap__tk')]

  expect(ticks).toHaveLength(41)
  expect(ticks[6].className).toBe('fmap__tk pop on')
  expect(ticks[20].className).toBe('fmap__tk now')
  expect(ticks[21].className).toBe('fmap__tk pro')
  expect(ticks[34].className).toBe('fmap__tk pop pro')
  expect(host.querySelector('.fmap__ruler')?.getAttribute('aria-hidden')).toBe('true')
})

test('the previous and next buttons and the arrow keys walk the rooms and wrap around', async () => {
  await render('annee')
  const control = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.fmap__ctl button')].find((node) => node.textContent?.includes(label))!

  await act(() => control('Suivant').click())
  expect(pressed()).toEqual(['2018'])
  await act(() => control('Précédent').click())
  await act(() => control('Précédent').click())
  expect(pressed()).toEqual(['2040'])

  const list = host.querySelector('.fmap__items')!
  const key = (name: string) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
    item('2040').dispatchEvent(event)
    return event
  }
  let event!: KeyboardEvent
  await act(() => { event = key('ArrowRight') })
  expect(event.defaultPrevented).toBe(true)
  expect(pressed()).toEqual(['2012'])
  expect(document.activeElement).toBe(item('2012'))
  await act(() => { key('ArrowDown') })
  expect(pressed()).toEqual(['2018'])
  await act(() => { key('ArrowUp') })
  await act(() => { key('ArrowLeft') })
  expect(pressed()).toEqual(['2040'])
  expect(document.activeElement).toBe(item('2040'))
  await act(() => { event = key('Enter') })
  expect(event.defaultPrevented).toBe(false)
  expect(list.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1)
})

test('switching tabs remounts the scene for the new view and releases the old one', async () => {
  await render('annee')
  await render('categorie')

  expect(map.dispose).toHaveBeenCalledOnce()
  expect(map.mountFuturisticMap).toHaveBeenCalledTimes(2)
  expect(sceneOptions().kind).toBe('categorie')
  expect(host.querySelector('h1')?.textContent).toBe('Constellations thématiques')
  expect(host.querySelector('.fmap__panel')?.classList.contains('left')).toBe(false)
  // Empty themes stay listed but cannot be chosen; the first filled one is shown.
  expect(item('Numérique et IA').disabled).toBe(true)
  expect(item('Numérique et IA').textContent).toContain('Aucune exposition')
  expect(pressed()).toEqual(['Santé'])
  expect(host.querySelector('.fmap__ctl span:not([aria-hidden])')?.textContent).toBe('Choisissez une constellation')
})

test('countries list their exhibits and open their room', async () => {
  const open = await render('pays')

  expect(host.querySelector('h1')?.textContent).toBe('Carte du monde')
  expect(pressed()).toEqual(['Belgique'])
  await act(() => item('France').click())
  expect([...host.querySelectorAll('.fmap__lst li')].map((node) => node.textContent)).toEqual(['Atelier de l’eau (2012)', 'Laboratoire mobile (2024)'])
  await act(() => host.querySelector<HTMLButtonElement>('.fmap__enter')!.click())
  expect(open).toHaveBeenCalledWith('FR')
})

test('light and text modes keep the lists without loading the scene', async () => {
  await render('pays', 'light')
  await render('pays', 'text')

  expect(map.mountFuturisticMap).not.toHaveBeenCalled()
  expect(host.querySelector('.fmap__stage')).toBeNull()
  expect(host.querySelector('.fmap')?.getAttribute('data-mode')).toBe('text')
})

test('without WebGL 2 the scene never loads, and a failed load keeps the lists', async () => {
  vi.stubGlobal('WebGL2RenderingContext', undefined)
  await render('annee')
  expect(map.mountFuturisticMap).not.toHaveBeenCalled()
  await act(() => root.unmount())

  vi.stubGlobal('WebGL2RenderingContext', class {})
  map.mountFuturisticMap.mockImplementation(() => { throw new Error('no context') })
  root = createRoot(host)
  await render('annee')
  expect(item('2012').getAttribute('aria-pressed')).toBe('true')
})

test('a scene that cannot mount leaves selection working', async () => {
  map.mountFuturisticMap.mockReturnValue(undefined)
  await render('annee')
  await act(() => item('2018').click())
  expect(map.select).not.toHaveBeenCalled()
  expect(pressed()).toEqual(['2018'])
})

test('leaving before the scene loads never mounts it', async () => {
  await act(async () => {
    // Mount and leave before the lazily loaded scene module resolves.
    flushSync(() => root.render(
      <MemoryRouter>
        <ArchiveMap kind="annee" mode="full" achievements={sampleAchievements} onOpenGroup={vi.fn()} />
      </MemoryRouter>,
    ))
    flushSync(() => root.render(null))
  })
  expect(map.mountFuturisticMap).not.toHaveBeenCalled()
})

test('an empty catalogue says so and offers no room', async () => {
  await render('annee', 'full', vi.fn(), [])

  expect(host.textContent).toContain('Aucune exposition disponible.')
  expect(host.querySelector('.fmap__panel')).toBeNull()
  expect(host.querySelector('.fmap__ctl')).toBeNull()
  expect(map.select).not.toHaveBeenCalled()
  const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
  host.querySelector('.fmap__items')!.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(false)
})
