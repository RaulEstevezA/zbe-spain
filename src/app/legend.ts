/**
 * Map legend: one row per verdict, with its colour, name and explanation.
 * Rendered by script because its texts are shared with the zone panel.
 */
import type { Language } from '../i18n/language'
import type { Verdict } from '../zones/restriction'
import { VERDICT_TEXTS } from '../zones/verdict-texts'

/**
 * Fills the legend list.
 *
 * @param list The `<ul>` that receives the rows.
 * @returns A function that shows the legend in a language.
 */
export function createLegend(list: HTMLElement): (language: Language) => void {
  const rows = (Object.keys(VERDICT_TEXTS) as Verdict[]).map((verdict) => {
    const item = document.createElement('li')
    item.className = 'legend__item'
    const swatch = document.createElement('span')
    swatch.className = `legend__swatch zone-swatch--${verdict}`
    swatch.setAttribute('aria-hidden', 'true')
    const name = document.createElement('strong')
    const description = document.createElement('span')
    const body = document.createElement('span')
    body.className = 'legend__body'
    body.append(name, description)
    item.append(swatch, body)
    list.append(item)
    return { verdict, name, description }
  })

  return (language) => {
    for (const { verdict, name, description } of rows) {
      name.textContent = VERDICT_TEXTS[verdict][language].name
      description.textContent = VERDICT_TEXTS[verdict][language].description
    }
  }
}
