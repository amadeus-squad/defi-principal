import { LithaLoader, type LithaLoaderOptions } from '@brahimelghalawi/litha-coffee-loader'
import './coffee.css'

/** Messages shown on the coffee machine's screen while each 3D scene loads. */
export const COFFEE_MESSAGES = {
  portal: 'Le portail du musée s’ouvre…',
  reveal: 'Les archives de 2046 se dévoilent…',
  room: 'La salle d’exposition s’éclaire…',
  map: 'La carte des archives se dessine…',
} as const

export type CoffeeMoment = keyof typeof COFFEE_MESSAGES

// The 3D scenes are decoration over pages that already work without them, so the loader
// never holds the visitor: Escape dismisses it (the scene keeps loading) and it disappears
// as soon as the scene is ready. Loads shorter than 300 ms (cached chunks) show nothing.
const OPTIONS: LithaLoaderOptions = { lang: 'fr', autoClose: true, dismissible: true, exit: 'instant' }

// The loader is a native modal <dialog>; jsdom (unit tests) has no showModal().
const canShowDialog = (): boolean =>
  typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function'

/**
 * Shows the Litha Espresso coffee loader while `operation` runs and returns it unchanged:
 * same result, same rejection.
 */
export function withCoffee<T>(operation: Promise<T>, moment: CoffeeMoment): Promise<T> {
  if (!canShowDialog()) return operation
  return LithaLoader.wrap(operation, { ...OPTIONS, messages: [COFFEE_MESSAGES[moment]] })
}
