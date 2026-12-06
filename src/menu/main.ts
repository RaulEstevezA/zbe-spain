/**
 * Entry point of the start menu page (index.html).
 *
 * Applies the site language, renders the label picker and tells the visitor what the
 * map will do with the chosen label. The menu makes no external requests: the map page
 * loads the zones when it opens.
 */
import '../styles/site.css'
import '../styles/labels.css'
import '../styles/menu.css'
import type { Language } from '../i18n/language'
import { startLanguageSwitcher } from '../i18n/language-switcher'
import { createPageTranslator } from '../i18n/page-translator'
import { createLabelPicker } from '../labels/label-picker'
import { readLabel, storeLabel } from '../labels/label-preference'
import { LABELS, type LabelCode } from '../labels/labels'

/** Page description, translated for search engines and link previews. */
const DESCRIPTION: Record<Language, string> = {
  es: 'Mapa de las Zonas de Bajas Emisiones de España con sus reglas actuales y comprobación de rutas en coche.',
  en: "Map of Spain's Low Emission Zones with their current rules and car route checking.",
}

/**
 * Text under the "Open map" button: confirms the chosen label or explains what happens without one.
 *
 * @param label The chosen label, or `null`.
 * @param language The page language.
 */
function statusText(label: LabelCode | null, language: Language): string {
  const name = LABELS.find((item) => item.code === label)?.name[language]
  if (language === 'en') {
    return name ? `Routes will be checked for: ${name}.` : 'No label chosen: you can browse the zones and pick one later to check routes.'
  }
  return name
    ? `Las rutas se comprobarán para: ${name}.`
    : 'Sin etiqueta elegida: podrás ver las zonas y elegirla después para comprobar rutas.'
}

const status = document.getElementById('label-status') as HTMLElement
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
let label = readLabel(localStorage)
let language: Language = 'es'

const picker = createLabelPicker(document.getElementById('label-options') as HTMLElement, label, (next) => {
  label = next
  storeLabel(localStorage, next)
  status.textContent = statusText(label, language)
})

startLanguageSwitcher(document.querySelector('.language-switch') as HTMLElement, [
  createPageTranslator(document),
  (next) => {
    language = next
    if (description) description.content = DESCRIPTION[next]
    picker.setLanguage(next)
    status.textContent = statusText(label, next)
  },
])
