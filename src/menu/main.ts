/**
 * Entry point of the start menu page (index.html).
 *
 * Applies the site language, renders the label picker and keeps "Open map" disabled
 * until the visitor picks a label. The label is not saved: it goes to the map in the
 * address (see labels/label-link.ts), so every visit starts with a new choice.
 * The menu makes no external requests: the map page loads the zones when it opens.
 */
import '../styles/site.css'
import '../styles/labels.css'
import '../styles/menu.css'
import type { Language } from '../i18n/language'
import { startLanguageSwitcher } from '../i18n/language-switcher'
import { createPageTranslator } from '../i18n/page-translator'
import { mapLinkFor } from '../labels/label-link'
import { createLabelPicker } from '../labels/label-picker'
import { LABELS, type LabelCode } from '../labels/labels'

/** Relative path of the map page. */
const MAP_PATH = './map.html'

/** Page description, translated for search engines and link previews. */
const DESCRIPTION: Record<Language, string> = {
  es: 'Mapa de las Zonas de Bajas Emisiones de España con sus reglas actuales y comprobación de rutas en coche.',
  en: "Map of Spain's Low Emission Zones with their current rules and car route checking.",
}

/**
 * Text next to the "Open map" button: confirms the chosen label or asks for one.
 *
 * @param label The chosen label, or `null`.
 * @param language The page language.
 */
function statusText(label: LabelCode | null, language: Language): string {
  const name = LABELS.find((item) => item.code === label)?.name[language]
  if (language === 'en') {
    return name ? `Routes will be checked for: ${name}.` : 'Choose your environmental label below to open the map.'
  }
  return name ? `Las rutas se comprobarán para: ${name}.` : 'Elige tu etiqueta ambiental, más abajo, para abrir el mapa.'
}

/**
 * Enables the map link for a label, or disables it when there is none.
 * A link has no `disabled` attribute: without `href` it is not focusable or clickable,
 * and `aria-disabled` tells assistive technologies why.
 *
 * @param link The "Open map" link.
 * @param label The chosen label, or `null`.
 */
function updateMapLink(link: HTMLAnchorElement, label: LabelCode | null): void {
  if (label) {
    link.href = mapLinkFor(MAP_PATH, label)
    link.removeAttribute('aria-disabled')
  } else {
    link.removeAttribute('href')
    link.setAttribute('aria-disabled', 'true')
  }
}

const status = document.getElementById('label-status') as HTMLElement
const mapLink = document.getElementById('open-map') as HTMLAnchorElement
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
let label: LabelCode | null = null
let language: Language = 'es'

const picker = createLabelPicker(document.getElementById('label-options') as HTMLElement, label, (next) => {
  label = next
  updateMapLink(mapLink, label)
  status.textContent = statusText(label, language)
})
updateMapLink(mapLink, label)

startLanguageSwitcher(document.querySelector('.language-switch') as HTMLElement, [
  createPageTranslator(document),
  (next) => {
    language = next
    if (description) description.content = DESCRIPTION[next]
    picker.setLanguage(next)
    status.textContent = statusText(label, next)
  },
])
