/**
 * Language selection shared by the whole personal website.
 *
 * The website, its tools, demos and games behave as a single site, so there is one
 * language for all of them, stored under the `lang` key of localStorage. The order is
 * always: the stored language, then the browser language, then English.
 * Storage is received as a parameter so the rules can be tested without a browser.
 */

/** Languages available in the demo. */
export type Language = 'es' | 'en'

/**
 * Locale used to format dates and numbers in each language. English uses the British
 * format ("1 January 2026"), closer to the Spanish order than the American one.
 */
export const LOCALES: Record<Language, string> = { es: 'es-ES', en: 'en-GB' }

/** localStorage key shared with the rest of the website. Do not prefix it. */
export const LANGUAGE_STORAGE_KEY = 'lang'

/** Language used when neither the stored nor the browser language is available. */
export const DEFAULT_LANGUAGE: Language = 'en'

/**
 * Checks whether a value is one of the available languages.
 *
 * @param value Any value, usually read from storage.
 * @returns `true` when the value is `es` or `en`.
 */
export function isLanguage(value: unknown): value is Language {
  return value === 'es' || value === 'en'
}

/**
 * Chooses the page language following the site-wide order.
 *
 * @param stored Value saved under `lang`, or `null` when there is none.
 * @param browserLanguage `navigator.language`, such as `es-ES` or `en-GB`.
 * @returns The language to show.
 */
export function resolveLanguage(stored: string | null, browserLanguage: string): Language {
  if (isLanguage(stored)) return stored
  const browser = browserLanguage.slice(0, 2).toLowerCase()
  return isLanguage(browser) ? browser : DEFAULT_LANGUAGE
}

/**
 * Reads the stored language without failing when storage is blocked.
 *
 * @param storage The storage to read, normally `localStorage`.
 * @returns The stored value, or `null` when it is missing or storage is unavailable.
 */
export function readStoredLanguage(storage: Pick<Storage, 'getItem'>): string | null {
  try {
    return storage.getItem(LANGUAGE_STORAGE_KEY)
  } catch {
    // Private mode or blocked storage: the browser language is used instead.
    return null
  }
}

/**
 * Saves the chosen language for the whole site.
 *
 * @param storage The storage to write, normally `localStorage`.
 * @param language The language chosen by the visitor.
 */
export function storeLanguage(storage: Pick<Storage, 'setItem'>, language: Language): void {
  try {
    storage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage is blocked: the page still changes language for this visit.
  }
}
