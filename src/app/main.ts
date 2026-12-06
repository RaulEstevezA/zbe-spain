/**
 * Entry point of the map page (map.html).
 *
 * Composes the page: the site language, the label chosen in the menu and the base map.
 * Each part lives in its own module; this file only connects them.
 */
import 'leaflet/dist/leaflet.css'
import '../styles/site.css'
import '../styles/labels.css'
import '../styles/map-page.css'
import type { Language } from '../i18n/language'
import { startLanguageSwitcher } from '../i18n/language-switcher'
import { createPageTranslator } from '../i18n/page-translator'
import { LABEL_PARAM, labelFromSearch } from '../labels/label-link'
import { createLabelPicker } from '../labels/label-picker'
import type { LabelCode } from '../labels/labels'
import { createBaseMap } from '../map/base-map'

/** Page description, translated for search engines and link previews. */
const DESCRIPTION: Record<Language, string> = {
  es: 'Mapa de las Zonas de Bajas Emisiones de España según tu etiqueta ambiental.',
  en: "Map of Spain's Low Emission Zones for your environmental label.",
}

/**
 * Text under the label picker.
 *
 * @param label The chosen label, or `null` when the map was opened without one.
 * @param language The page language.
 */
function labelHint(label: LabelCode | null, language: Language): string {
  if (label) return ''
  return language === 'en' ? 'Choose your label to see which zones restrict it.' : 'Elige tu etiqueta para ver qué zonas la restringen.'
}

/**
 * Keeps the label in the address, so reloading or sharing the page keeps the choice.
 * The label is not stored anywhere else.
 *
 * @param label The label chosen in the panel.
 */
function rememberInAddress(label: LabelCode): void {
  const url = new URL(location.href)
  url.searchParams.set(LABEL_PARAM, label)
  history.replaceState(null, '', url)
}

const hint = document.getElementById('label-hint') as HTMLElement
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
let label = labelFromSearch(location.search)
let language: Language = 'es'

const picker = createLabelPicker(document.getElementById('label-options') as HTMLElement, label, (next) => {
  label = next
  rememberInAddress(next)
  hint.textContent = labelHint(label, language)
})

// The map starts with the attribution in Spanish, the language of the HTML; the language
// switcher applies the real language at once through its listeners.
const baseMap = createBaseMap(document.getElementById('map') as HTMLElement, language)

startLanguageSwitcher(document.querySelector('.language-switch') as HTMLElement, [
  createPageTranslator(document),
  (next) => {
    language = next
    if (description) description.content = DESCRIPTION[next]
    picker.setLanguage(next)
    hint.textContent = labelHint(label, next)
    baseMap.setLanguage(next)
  },
])
