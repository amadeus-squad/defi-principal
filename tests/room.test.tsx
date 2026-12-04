import { act } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { MuseumFilter, RenderMode } from '../src/app/contracts'
import { sampleAchievements } from '../src/app/fixtures'
import { Room } from '../src/scenes/room/Room'

const room = vi.hoisted(() => ({
  setFreeView: vi.fn(),
  dispose: vi.fn(),
  mountSphereRoom: vi.fn(),
}))

vi.mock('../src/scenes/room/sphereRoom', () => ({ mountSphereRoom: room.mountSphereRoom }))

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('WebGL2RenderingContext', class {})
  room.mountSphereRoom.mockImplementation(() => ({ setFreeView: room.setFreeView, dispose: room.dispose }))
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

async function render(filter: MuseumFilter, mode: RenderMode = 'full', onBack = vi.fn()) {
  await act(() => root.render(
    <Room filter={filter} achievements={sampleAchievements} mode={mode} onSelect={vi.fn()} onBack={onBack} />,
  ))
  // Let the lazily loaded scene module resolve.
  await act(async () => {})
  return onBack
}

function button(label: string) {
  return [...host.querySelectorAll('button')].find(({ textContent }) => textContent?.includes(label))
}

test('the room is named after its group, takes focus and offers a labelled way back', async () => {
  const onBack = await render({ kind: 'pays', value: 'FR' })

  const heading = host.querySelector('h1')!
  expect(heading.textContent).toBe('France')
  expect(document.activeElement).toBe(heading)
  const back = button('Retour à la carte')!
  expect(back.type).toBe('button')
  await act(() => back.click())
  expect(onBack).toHaveBeenCalledOnce()
})

test('a value the catalogue does not group is shown as is', async () => {
  await render({ kind: 'annee', value: '1999' })
  expect(host.querySelector('h1')?.textContent).toBe('1999')
})

test('the full room mounts the interactive scene and toggles the free view', async () => {
  await render({ kind: 'annee', value: '2018' })

  expect(room.mountSphereRoom).toHaveBeenCalledWith(host.querySelector('.museum-room__stage'), expect.objectContaining({ interactive: true, items: expect.any(Array) }))
  const toggle = button('Vue libre')!
  expect(toggle.getAttribute('aria-pressed')).toBe('false')
  await act(() => toggle.click())
  expect(room.setFreeView).toHaveBeenLastCalledWith(true)
  expect(toggle.getAttribute('aria-pressed')).toBe('true')
  await act(() => toggle.click())
  expect(room.setFreeView).toHaveBeenLastCalledWith(false)
  expect(toggle.getAttribute('aria-pressed')).toBe('false')
})

test('light mode mounts a still scene without the free view, and leaving releases it', async () => {
  await render({ kind: 'annee', value: '2018' }, 'light')

  expect(room.mountSphereRoom).toHaveBeenCalledWith(expect.any(HTMLDivElement), expect.objectContaining({ interactive: false }))
  expect(button('Vue libre')).toBeUndefined()
  await act(() => root.render(null))
  expect(room.dispose).toHaveBeenCalledOnce()
})

test('changing mode remounts the scene and resets the free view', async () => {
  await render({ kind: 'annee', value: '2018' })
  await act(() => button('Vue libre')!.click())
  await render({ kind: 'annee', value: '2018' }, 'light')
  await render({ kind: 'annee', value: '2018' })

  expect(room.dispose).toHaveBeenCalledTimes(2)
  expect(room.mountSphereRoom).toHaveBeenCalledTimes(3)
  expect(button('Vue libre')!.getAttribute('aria-pressed')).toBe('false')
})

test('text mode, a missing WebGL 2 and a failed load keep the name and the way back', async () => {
  await render({ kind: 'annee', value: '2018' }, 'text')
  expect(room.mountSphereRoom).not.toHaveBeenCalled()
  expect(host.querySelector('.museum-room')?.getAttribute('data-mode')).toBe('text')

  vi.stubGlobal('WebGL2RenderingContext', undefined)
  await render({ kind: 'annee', value: '2018' })
  expect(room.mountSphereRoom).not.toHaveBeenCalled()

  vi.stubGlobal('WebGL2RenderingContext', class {})
  room.mountSphereRoom.mockImplementation(() => { throw new Error('no context') })
  await render({ kind: 'annee', value: '2012' }, 'light')
  expect(host.querySelector('h1')?.textContent).toBe('2012')
  expect(button('Retour à la carte')).toBeDefined()
})

test('a room passes only its supplied achievements to the scene and selects the same IDs without WebGL', async () => {
  const achievements = [sampleAchievements[5]]
  const onSelect = vi.fn()
  const props = { filter: { kind: 'annee', value: '2040' } as MuseumFilter, achievements, onSelect, onBack: vi.fn() }
  await act(() => root.render(<Room {...props} mode="full" />))
  await act(async () => {})

  const { items, onSelect: selectFromScene } = room.mountSphereRoom.mock.lastCall![1]
  expect(items).toEqual([expect.objectContaining({ id: achievements[0].id, title: achievements[0].title })])
  selectFromScene(achievements[0].id)
  expect(onSelect).toHaveBeenLastCalledWith(achievements[0].id)

  await act(() => root.render(<Room {...props} mode="text" />))
  await act(() => button(achievements[0].title)!.click())
  expect(onSelect).toHaveBeenCalledTimes(2)
  expect(onSelect).toHaveBeenLastCalledWith(achievements[0].id)
})

test('a scene that cannot mount offers no free view', async () => {
  room.mountSphereRoom.mockReturnValue(undefined)
  await render({ kind: 'annee', value: '2018' })
  expect(button('Vue libre')).toBeUndefined()
})

test('leaving before the scene loads never mounts it', async () => {
  await act(async () => {
    flushSync(() => root.render(
      <Room filter={{ kind: 'annee', value: '2018' }} achievements={sampleAchievements} mode="full" onSelect={vi.fn()} onBack={vi.fn()} />,
    ))
    flushSync(() => root.render(null))
  })
  expect(room.mountSphereRoom).not.toHaveBeenCalled()
})
