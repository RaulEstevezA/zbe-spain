/**
 * Passing the chosen label from the menu to the map.
 *
 * The label is not saved anywhere: the menu adds it to the map address as `?label=`,
 * and the map reads it from there. Opening the map again from the menu always starts
 * with a new choice. Both functions are pure, so they can be tested without a browser.
 */
import { isLabelCode, type LabelCode } from './labels'

/** Name of the query parameter that carries the label code. */
export const LABEL_PARAM = 'label'

/**
 * Builds the map address for a label.
 *
 * @param mapPath Relative path of the map page, such as `./map.html`.
 * @param label The label chosen in the menu.
 * @returns The path with the label as a query parameter.
 */
export function mapLinkFor(mapPath: string, label: LabelCode): string {
  return `${mapPath}?${new URLSearchParams({ [LABEL_PARAM]: label })}`
}

/**
 * Reads the label from the query string of the map page.
 *
 * @param search `location.search`, such as `?label=ECO`.
 * @returns The label, or `null` when it is missing or not a known code.
 */
export function labelFromSearch(search: string): LabelCode | null {
  const value = new URLSearchParams(search).get(LABEL_PARAM)
  return isLabelCode(value) ? value : null
}
