/**
 * The visitor's environmental label, remembered as a preference.
 *
 * The label is a preference, not user data, so it is kept in localStorage under the
 * demo's own prefix. It is shared by the menu and the map. Storage is received as a
 * parameter so the rules can be tested without a browser.
 */
import { isLabelCode, type LabelCode } from './labels'

/** localStorage key of the chosen label. */
export const LABEL_STORAGE_KEY = 'zbeSpain.label'

/**
 * Reads the saved label.
 *
 * @param storage The storage to read, normally `localStorage`.
 * @returns The saved label, or `null` when there is none, it is not valid or storage is blocked.
 */
export function readLabel(storage: Pick<Storage, 'getItem'>): LabelCode | null {
  try {
    const value = storage.getItem(LABEL_STORAGE_KEY)
    return isLabelCode(value) ? value : null
  } catch {
    // Storage is blocked: the visitor chooses again on each visit.
    return null
  }
}

/**
 * Saves the chosen label.
 *
 * @param storage The storage to write, normally `localStorage`.
 * @param label The label chosen by the visitor.
 */
export function storeLabel(storage: Pick<Storage, 'setItem'>, label: LabelCode): void {
  try {
    storage.setItem(LABEL_STORAGE_KEY, label)
  } catch {
    // Storage is blocked: the choice still applies to the current page.
  }
}
