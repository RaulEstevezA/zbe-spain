/**
 * Environmental label picker: one radio card per DGT label.
 *
 * Used by the menu and, later, by the map panel. It only renders and reports the
 * choice; saving it is the caller's job. The cards are created by script because their
 * texts come from {@link LABELS}, so they translate themselves through {@link LabelPicker.setLanguage}.
 */
import type { Language } from '../i18n/language'
import { LABELS, type LabelCode } from './labels'

/** Controls returned by {@link createLabelPicker}. */
export interface LabelPicker {
  /** Shows the card texts in the given language. */
  setLanguage(language: Language): void
}

/**
 * Renders the label cards inside a container.
 *
 * @param container Element that receives the cards, inside a `<fieldset>`.
 * @param selected Label checked at the start, or `null` for none.
 * @param onChange Called with the label every time the visitor picks one.
 * @returns Controls to translate the cards.
 */
export function createLabelPicker(container: HTMLElement, selected: LabelCode | null, onChange: (label: LabelCode) => void): LabelPicker {
  const texts = LABELS.map((label) => {
    const card = document.createElement('label')
    card.className = 'label-card'

    const input = document.createElement('input')
    input.type = 'radio'
    input.name = 'label'
    input.value = label.code
    input.checked = label.code === selected
    // The browser must not restore an old choice on reload: the menu always starts empty.
    input.autocomplete = 'off'
    input.addEventListener('change', () => onChange(label.code))

    // Badge drawn like the DGT sticker (styles/labels.css); "A" has no sticker, so it gets a dash.
    const code = document.createElement('span')
    code.className = 'label-badge'
    code.dataset.label = label.code
    code.textContent = label.code === 'A' ? '—' : label.code
    code.setAttribute('aria-hidden', 'true')

    const name = document.createElement('strong')
    name.className = 'label-card__name'
    const vehicles = document.createElement('span')
    vehicles.className = 'label-card__vehicles'

    const body = document.createElement('span')
    body.className = 'label-card__body'
    body.append(name, vehicles)
    card.append(input, code, body)
    container.append(card)
    return { label, name, vehicles }
  })

  return {
    setLanguage(language) {
      for (const { label, name, vehicles } of texts) {
        name.textContent = label.name[language]
        vehicles.textContent = label.vehicles[language]
      }
    },
  }
}
