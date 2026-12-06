/**
 * Zone selector: a list of every zone, alphabetical by municipality.
 *
 * It is the keyboard and screen reader alternative to clicking a zone on the map, and a
 * quick way to jump to a city. Choosing a zone selects it and moves the map to it.
 */
import { LOCALES, type Language } from '../i18n/language'
import type { Zone } from '../zones/zone'

/** Name of a zone in the list: the municipality, and the zone name when it adds something. */
function optionText(zone: Zone): string {
  return zone.name.toLowerCase().includes(zone.municipality.toLowerCase()) ? zone.name : `${zone.municipality} · ${zone.name}`
}

/** Controls returned by {@link createZoneFinder}. */
export interface ZoneFinder {
  /** Fills the list with the loaded zones. */
  setZones(zones: readonly Zone[]): void
  /** Shows a zone as chosen, or none with `null`. */
  select(id: string | null): void
  setLanguage(language: Language): void
}

/**
 * Connects the zone selector.
 *
 * @param select The `<select>` element.
 * @param onChoose Called with the zone the visitor chooses.
 */
export function createZoneFinder(select: HTMLSelectElement, onChoose: (zone: Zone) => void): ZoneFinder {
  const placeholder = select.querySelector('option[value=""]') ?? document.createElement('option')
  placeholder.setAttribute('value', '')
  let zones: readonly Zone[] = []
  let language: Language = 'es'

  select.addEventListener('change', () => {
    const zone = zones.find((item) => item.id === select.value)
    if (zone) onChoose(zone)
  })

  const render = (): void => {
    const chosen = select.value
    placeholder.textContent = language === 'en' ? 'Choose a zone' : 'Elige una zona'
    const collator = new Intl.Collator(LOCALES[language])
    const options = [...zones]
      .map((zone) => ({ id: zone.id, text: optionText(zone) }))
      .sort((a, b) => collator.compare(a.text, b.text))
      .map(({ id, text }) => {
        const option = document.createElement('option')
        option.value = id
        option.textContent = text
        return option
      })
    select.replaceChildren(placeholder, ...options)
    select.value = chosen
    select.disabled = zones.length === 0
  }

  render()
  return {
    setZones(next) {
      zones = next
      render()
    },
    select(id) {
      select.value = id ?? ''
    },
    setLanguage(next) {
      language = next
      render()
    },
  }
}
