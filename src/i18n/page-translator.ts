/**
 * Translation of the static HTML of a page.
 *
 * The HTML is written in Spanish. Each translatable element carries its English text in
 * `data-en`, and an English accessible name in `data-en-label` when it has an
 * `aria-label`, and an English placeholder in `data-en-placeholder` for text fields.
 * The Spanish originals are read once, so the page can switch back and
 * forth without reloading. Content created by scripts translates itself instead: it
 * subscribes through the language switcher.
 */
import type { Language } from './language'

/** One translatable text or attribute with its two versions. */
interface Translation {
  apply(language: Language): void
}

/**
 * Creates a text translation that replaces the element's text content.
 *
 * @param element Element with a `data-en` attribute.
 * @returns The translation, holding the Spanish text found in the HTML.
 */
function textTranslation(element: HTMLElement): Translation {
  const es = element.textContent ?? ''
  const en = element.dataset.en ?? es
  return { apply: (language) => (element.textContent = language === 'en' ? en : es) }
}

/**
 * Creates a translation of the element's `aria-label`.
 *
 * @param element Element with `aria-label` and `data-en-label` attributes.
 * @returns The translation, holding the Spanish label found in the HTML.
 */
function labelTranslation(element: HTMLElement): Translation {
  const es = element.getAttribute('aria-label') ?? ''
  const en = element.dataset.enLabel ?? es
  return { apply: (language) => element.setAttribute('aria-label', language === 'en' ? en : es) }
}

/**
 * Creates a translation of a text field's placeholder.
 *
 * @param element Field with `placeholder` and `data-en-placeholder` attributes.
 * @returns The translation, holding the Spanish placeholder found in the HTML.
 */
function placeholderTranslation(element: HTMLElement): Translation {
  const es = element.getAttribute('placeholder') ?? ''
  const en = element.dataset.enPlaceholder ?? es
  return { apply: (language) => element.setAttribute('placeholder', language === 'en' ? en : es) }
}

/**
 * Collects every translatable text and label under a root element.
 *
 * @param root Usually `document`.
 * @returns A function that shows the page in the given language.
 */
export function createPageTranslator(root: ParentNode): (language: Language) => void {
  const translations = [
    ...[...root.querySelectorAll<HTMLElement>('[data-en]')].map(textTranslation),
    ...[...root.querySelectorAll<HTMLElement>('[data-en-label]')].map(labelTranslation),
    ...[...root.querySelectorAll<HTMLElement>('[data-en-placeholder]')].map(placeholderTranslation),
  ]
  return (language) => {
    for (const translation of translations) translation.apply(language)
  }
}
