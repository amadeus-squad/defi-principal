import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { sampleAchievements } from '../src/app/fixtures'
import { ExhibitionList } from '../src/ui/components/ExhibitionList'
import { countryName, exhibitionCount } from '../src/i18n/fr/interface'
import { MuseumControls } from '../src/ui/components/MuseumControls'
import { SkipLink } from '../src/ui/components/SkipLink'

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
  vi.unstubAllGlobals()
})

test('displays both progress values and sends the selected mode and actions to the caller', async () => {
  const onModeChange = vi.fn()
  const onReturn = vi.fn()
  const onResetProgress = vi.fn()
  const actions = { onModeChange, onReturn, onResetProgress }

  await act(() => root.render(
    <MuseumControls
      {...actions}
      mode="light"
      progress={{ restored: 2, total: 8, percent: 25 }}
      roomProgress={{ restored: 1, total: 2, percent: 50 }}
      canReturn
    />,
  ))

  const meters = [...host.querySelectorAll('progress')]
  expect(meters.map(({ value }) => value)).toEqual([25, 50])
  expect(meters.map((meter) => meter.labels?.[0]?.textContent)).toEqual([
    'Souvenirs restaurés dans le musée',
    'Souvenirs restaurés dans la salle',
  ])
  expect(host.querySelector<HTMLInputElement>('input:checked')?.value).toBe('light')
  const textMode = host.querySelector<HTMLInputElement>('input[value="text"]')
  const [returnButton, resetButton] = host.querySelectorAll('button')
  await act(() => textMode?.click())
  await act(() => returnButton.click())
  await act(() => resetButton.click())
  expect(onModeChange).toHaveBeenCalledWith('text')
  expect(onReturn).toHaveBeenCalledOnce()
  expect(onResetProgress).toHaveBeenCalledOnce()

  await act(() => root.render(
    <MuseumControls
      {...actions}
      mode="text"
      progress={{ restored: 0, total: 8, percent: 0 }}
      roomProgress={null}
      canReturn={false}
    />,
  ))
  expect(host.querySelector<HTMLInputElement>('input:checked')?.value).toBe('text')
  expect(host.querySelectorAll('progress')).toHaveLength(1)
  expect(host.querySelectorAll('button')).toHaveLength(1)
  expect(host.querySelector('button')?.getAttribute('aria-disabled')).toBe('true')
  await act(() => host.querySelector('button')?.click())
  expect(onResetProgress).toHaveBeenCalledOnce()
})

test('lists the exhibitions in HTML and sends the selected exhibition ID', async () => {
  const onSelect = vi.fn()
  const onBack = vi.fn()

  await act(() => root.render(
    <ExhibitionList achievements={sampleAchievements} onSelect={onSelect} onBack={onBack} />,
  ))

  const rows = host.querySelectorAll('li')
  expect(rows).toHaveLength(6)
  expect(rows[0].textContent).toContain('France, Belgique')
  expect(rows[5].textContent).toContain('Scénario prospectif')
  expect(rows[5].querySelector('time')?.dateTime).toBe('2040')
  await act(() => rows[5].querySelector('button')?.click())
  expect(onSelect).toHaveBeenCalledWith('navette-cotiere')
  await act(() => host.querySelector<HTMLButtonElement>('header button')?.click())
  expect(onBack).toHaveBeenCalledOnce()

  await act(() => root.render(<ExhibitionList achievements={[]} onSelect={onSelect} />))
  expect(host.textContent).toContain('Aucune exposition à afficher.')
  expect(host.querySelector('button')).toBeNull()
})

test('links to the given content target', async () => {
  await act(() => root.render(<SkipLink target="contenu-principal" />))

  const link = host.querySelector('a')
  expect(link?.getAttribute('href')).toBe('#contenu-principal')
  expect(link?.textContent).toBe('Aller au contenu')
  expect(link?.className).toBe('museum-skip')
})

test('formats exhibition counts and falls back to the country code', () => {
  expect(exhibitionCount(1)).toBe('1 exposition')
  expect(exhibitionCount(3)).toBe('3 expositions')
  expect(countryName('MR')).toBe('Mauritanie')
  const of = vi.spyOn(Intl.DisplayNames.prototype, 'of').mockReturnValue(undefined)
  expect(countryName('XK')).toBe('XK')
  of.mockRestore()
})
