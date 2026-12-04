import { LithaLoader } from '@brahimelghalawi/litha-coffee-loader'
import { afterEach, expect, test, vi } from 'vitest'
import { COFFEE_MESSAGES, withCoffee } from '../src/loading/withCoffee'

afterEach(() => vi.restoreAllMocks())

test('without a modal dialog (jsdom) the operation is returned untouched', async () => {
  const wrap = vi.spyOn(LithaLoader, 'wrap')
  const operation = Promise.resolve('scene')
  expect(withCoffee(operation, 'room')).toBe(operation)
  await expect(operation).resolves.toBe('scene')
  expect(wrap).not.toHaveBeenCalled()
})

test('with a modal dialog the coffee loader wraps the load with the scene message', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: () => {} })
  const wrap = vi.spyOn(LithaLoader, 'wrap').mockImplementation(async (operation) => operation)
  try {
    await expect(withCoffee(Promise.resolve('map'), 'map')).resolves.toBe('map')
    expect(wrap).toHaveBeenCalledWith(expect.any(Promise), expect.objectContaining({
      messages: [COFFEE_MESSAGES.map],
      lang: 'fr',
      dismissible: true,
      exit: 'instant',
    }))
    const failure = new Error('chunk failed')
    await expect(withCoffee(Promise.reject(failure), 'portal')).rejects.toBe(failure)
  } finally {
    delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal
  }
})
