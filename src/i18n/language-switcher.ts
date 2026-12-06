/**
 * Language switcher of the site header.
 *
 * Applies the initial language, keeps the EN/ES buttons in sync and notifies the page
 * when the visitor changes language. The change is saved under the site-wide `lang` key
 * and shown with the site's fade (a view transition), which is skipped when the visitor
 * prefers reduced motion. It also removes `html.i18n-pending`, the class that hides
 * `<main>` until the first translation is applied (see the inline script of each page).
 */
import { isLanguage, readStoredLanguage, resolveLanguage, storeLanguage, type Language } from './language'

/** Receives the language every time it is applied, including the first time. */
export type LanguageListener = (language: Language) => void

/** Accessible name of the button group, in each language. */
const GROUP_LABEL: Record<Language, string> = { es: 'Idioma', en: 'Language' }

/**
 * Runs a DOM update inside the site's fade when the browser supports it.
 *
 * @param update The change to show.
 */
function withFade(update: () => void): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (document.startViewTransition && !reduced) {
    document.startViewTransition(update)
  } else {
    update()
  }
}

/**
 * Starts the language switcher.
 *
 * @param group Element with `role="group"` that contains one button per language,
 *   each with its code in the `lang` attribute.
 * @param listeners Functions that show the page in a language. They are called at once
 *   with the initial language and again after every change.
 * @returns The initial language.
 */
export function startLanguageSwitcher(group: HTMLElement, listeners: LanguageListener[]): Language {
  const buttons = [...group.querySelectorAll<HTMLButtonElement>('button[lang]')]
  let current = resolveLanguage(readStoredLanguage(localStorage), navigator.language)

  const apply = (language: Language): void => {
    current = language
    document.documentElement.lang = language
    group.setAttribute('aria-label', GROUP_LABEL[language])
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.lang === language))
    for (const listener of listeners) listener(language)
  }

  apply(current)
  document.documentElement.classList.remove('i18n-pending')

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const next = button.lang
      if (!isLanguage(next) || next === current) return
      storeLanguage(localStorage, next)
      withFade(() => apply(next))
    })
  }
  return current
}
