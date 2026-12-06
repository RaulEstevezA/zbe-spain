/**
 * Base map: a Leaflet map with OpenStreetMap tiles, centred on Spain.
 *
 * It only knows about the map itself. Zones, routes and markers are added by other
 * modules as Leaflet layers, so this file does not change when they do.
 */
import L from 'leaflet'
import type { Language } from '../i18n/language'

/** OpenStreetMap standard tiles. Their usage policy requires the attribution below. */
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/** Highest zoom the OpenStreetMap tile servers provide. */
const MAX_ZOOM = 19

/**
 * Area shown when the map opens: the peninsula and the Balearic Islands.
 * Ceuta, Melilla and the Canary Islands are reached by moving the map or by
 * selecting a zone, so the first view stays readable on small screens.
 */
export const SPAIN_BOUNDS = L.latLngBounds([35.9, -9.5], [43.9, 4.4])

/** Tile attribution in each language, linked to the OpenStreetMap copyright page. */
const ATTRIBUTION: Record<Language, string> = {
  es: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">colaboradores de OpenStreetMap</a>',
  en: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
}

/** Controls returned by {@link createBaseMap}. */
export interface BaseMap {
  /** The Leaflet map, for the modules that add layers to it. */
  map: L.Map
  /** Shows the attribution in the given language. */
  setLanguage(language: Language): void
  /** Moves the map back to the first view. */
  showSpain(): void
}

/**
 * Creates the map inside a container.
 *
 * @param container Element that receives the map. It must have a height.
 * @param language Language of the attribution at the start.
 * @returns The map and its controls.
 */
export function createBaseMap(container: HTMLElement, language: Language): BaseMap {
  const map = L.map(container, { zoomControl: true, attributionControl: true, minZoom: 4 })
  map.attributionControl.setPrefix('<a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>')
  L.tileLayer(TILE_URL, { maxZoom: MAX_ZOOM }).addTo(map)

  let attribution = ATTRIBUTION[language]
  map.attributionControl.addAttribution(attribution)

  const showSpain = (): void => {
    map.fitBounds(SPAIN_BOUNDS, { animate: false })
  }
  showSpain()

  return {
    map,
    setLanguage(next) {
      map.attributionControl.removeAttribution(attribution)
      attribution = ATTRIBUTION[next]
      map.attributionControl.addAttribution(attribution)
    },
    showSpain,
  }
}
