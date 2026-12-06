/**
 * Entry point of the map page (map.html).
 *
 * Composes the page: the site language, the label chosen in the menu, the base map and
 * the zones loaded from Atlas ZBE, coloured by their verdict for that label. Each part
 * lives in its own module; this file only connects them and keeps the shared state
 * (language, label and loaded zones).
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
import { createZoneLayer, type ZoneLayer } from '../map/zone-layer'
import { loadAtlasZones, ZoneLoadError } from '../zones/atlas-zbe-source'
import { spanishMoment } from '../zones/clock'
import { assessZone, type Verdict } from '../zones/restriction'
import type { Zone } from '../zones/zone'
import { createDataStatus } from './data-status'
import { createLegend } from './legend'
import { createZoneFinder } from './zone-finder'
import { createZonePanel } from './zone-panel'

/** Page description, translated for search engines and link previews. */
const DESCRIPTION: Record<Language, string> = {
  es: 'Mapa de las Zonas de Bajas Emisiones de España según tu etiqueta ambiental.',
  en: "Map of Spain's Low Emission Zones for your environmental label.",
}

/** Verdicts depend on the time of day, so they are recalculated this often. */
const REASSESS_INTERVAL_MS = 60_000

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

/**
 * Gives every zone its verdict for a label at the current moment.
 *
 * @param zones The loaded zones.
 * @param label The chosen label.
 * @returns The verdict of each zone, by zone id.
 */
function assessAll(zones: readonly Zone[], label: LabelCode): Map<string, Verdict> {
  const now = spanishMoment(new Date())
  return new Map(zones.map((zone) => [zone.id, assessZone(zone, label, now).verdict]))
}

const hint = document.getElementById('label-hint') as HTMLElement
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
let label = labelFromSearch(location.search)
let language: Language = 'es'
let zones: Zone[] = []
let zoneLayer: ZoneLayer | null = null
let selectedZone: Zone | null = null

/** Shows the selected zone in the panel, assessed for the current label. */
function refreshZonePanel(): void {
  zonePanel.show(
    selectedZone && {
      zone: selectedZone,
      label,
      assessment: label ? assessZone(selectedZone, label, spanishMoment(new Date())) : null,
    },
  )
}

/** Colours the zones for the current label, or neutrally when there is none. */
function refreshVerdicts(): void {
  if (label) document.body.dataset.label = label
  zoneLayer?.setVerdicts(label ? assessAll(zones, label) : null)
  refreshZonePanel()
}

/**
 * Selects a zone everywhere it appears: on the map, in the list and in the panel.
 *
 * @param zone The zone to select, or `null` to clear the selection.
 * @param showOnMap Whether to move the map to the zone, as when it is chosen in the list.
 */
function selectZone(zone: Zone | null, showOnMap = false): void {
  selectedZone = zone
  zoneLayer?.select(zone?.id ?? null)
  zoneFinder.select(zone?.id ?? null)
  if (zone && showOnMap) zoneLayer?.showZone(zone.id)
  refreshZonePanel()
}

const picker = createLabelPicker(document.getElementById('label-options') as HTMLElement, label, (next) => {
  label = next
  rememberInAddress(next)
  hint.textContent = labelHint(label, language)
  refreshVerdicts()
})

// The map starts with the attribution in Spanish, the language of the HTML; the language
// switcher applies the real language at once through its listeners.
const baseMap = createBaseMap(document.getElementById('map') as HTMLElement, language)

const dataStatus = createDataStatus(
  document.getElementById('data-status') as HTMLElement,
  document.getElementById('data-retry') as HTMLButtonElement,
  () => void loadZones(),
)
const showLegend = createLegend(document.getElementById('legend') as HTMLElement)
const zonePanel = createZonePanel(document.getElementById('zone-panel') as HTMLElement, () => selectZone(null))
const zoneFinder = createZoneFinder(document.getElementById('zone-finder') as HTMLSelectElement, (zone) => selectZone(zone, true))

startLanguageSwitcher(document.querySelector('.language-switch') as HTMLElement, [
  createPageTranslator(document),
  (next) => {
    language = next
    if (description) description.content = DESCRIPTION[next]
    picker.setLanguage(next)
    hint.textContent = labelHint(label, next)
    baseMap.setLanguage(next)
    dataStatus.setLanguage(next)
    showLegend(next)
    zonePanel.setLanguage(next)
    zoneFinder.setLanguage(next)
  },
])

/**
 * Lists the credits Atlas ZBE publishes with its data, as the ODbL licence requires.
 *
 * @param lines One credit per source, in Spanish, as published.
 */
function showCredits(lines: readonly string[]): void {
  const list = document.getElementById('credits-list') as HTMLElement
  list.replaceChildren(
    ...lines.map((line) => {
      const item = document.createElement('li')
      item.textContent = line
      return item
    }),
  )
}

/** Downloads the zones and draws them. Called at start and by the retry button. */
async function loadZones(): Promise<void> {
  dataStatus.show({ kind: 'loading' })
  try {
    const data = await loadAtlasZones()
    zones = data.zones
    zoneLayer = createZoneLayer(baseMap.map, zones, (zone) => selectZone(zone))
    zoneFinder.setZones(zones)
    showCredits(data.attribution)
    refreshVerdicts()
    dataStatus.show({ kind: 'loaded', data })
  } catch (error) {
    dataStatus.show({ kind: 'failed', reason: error instanceof ZoneLoadError ? error.kind : 'unexpected' })
    if (!(error instanceof ZoneLoadError)) console.error(error)
  }
}

void loadZones()
setInterval(refreshVerdicts, REASSESS_INTERVAL_MS)
