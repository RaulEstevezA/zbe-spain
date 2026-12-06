/**
 * Details of the selected zone: what it means for the chosen label, its rules and its
 * sources, with a link to the official page of the city council.
 *
 * The panel is rebuilt on each selection and language change from the last zone shown.
 * Texts written by Atlas ZBE (summary, notes, next change) only exist in Spanish; in the
 * English interface they are marked with `lang="es"` and introduced as Spanish text.
 */
import type { Language } from '../i18n/language'
import { LABELS, type LabelCode } from '../labels/labels'
import type { Assessment } from '../zones/restriction'
import { formatDate, ruleText, SANCTION_STATE_TEXTS } from '../zones/rule-texts'
import { CONDITION_TEXTS, VERDICT_TEXTS } from '../zones/verdict-texts'
import type { Zone } from '../zones/zone'

/** What the panel shows: a zone and, when a label is chosen, its assessment. */
export interface ZoneSelection {
  zone: Zone
  label: LabelCode | null
  assessment: Assessment | null
}

/** Fixed texts of the panel. */
const TEXTS = {
  es: {
    forLabel: (name: string) => `Para tu etiqueta (${name})`,
    noLabel: 'Elige tu etiqueta para saber si puedes entrar.',
    rules: 'Reglas que afectan a tu etiqueta',
    state: 'Situación de la zona',
    perimeter: 'Perímetro',
    official: 'oficial',
    approximate: 'aproximado: puede no coincidir exactamente con la ordenanza',
    verified: 'Revisado por Atlas ZBE',
    confidence: 'Fiabilidad de los datos',
    confidenceValues: { alta: 'alta', media: 'media', baja: 'baja' },
    summary: 'Resumen de Atlas ZBE',
    nextChange: 'Próximo cambio',
    officialLink: 'Normativa del ayuntamiento',
    spanishNote: '',
  },
  en: {
    forLabel: (name: string) => `For your label (${name})`,
    noLabel: 'Choose your label to know whether you can enter.',
    rules: 'Rules that affect your label',
    state: 'Zone status',
    perimeter: 'Boundary',
    official: 'official',
    approximate: 'approximate: it may not match the bylaw exactly',
    verified: 'Checked by Atlas ZBE',
    confidence: 'Data reliability',
    confidenceValues: { alta: 'high', media: 'medium', baja: 'low' },
    summary: 'Atlas ZBE summary',
    nextChange: 'Next change',
    officialLink: 'City council rules',
    spanishNote: ' (in Spanish)',
  },
} as const

/** Creates an element with a class and, optionally, its text. */
function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** Paragraph with text written by Atlas ZBE, marked as Spanish. */
function spanishText(className: string, text: string): HTMLParagraphElement {
  const paragraph = element('p', className, text)
  paragraph.lang = 'es'
  return paragraph
}

/** Box with the verdict of the zone for the chosen label. */
function verdictBox(selection: ZoneSelection, language: Language): HTMLElement {
  const box = element('div', 'zone-verdict')
  if (!selection.label || !selection.assessment) {
    box.append(element('p', 'zone-verdict__description', TEXTS[language].noLabel))
    return box
  }
  const { verdict } = selection.assessment
  const labelName = LABELS.find((label) => label.code === selection.label)?.name[language] ?? selection.label
  box.dataset.verdict = verdict
  const swatch = element('span', `legend__swatch zone-swatch--${verdict}`)
  swatch.setAttribute('aria-hidden', 'true')
  const body = element('div', 'zone-verdict__body')
  body.append(
    element('p', 'zone-verdict__label', TEXTS[language].forLabel(labelName)),
    element('p', 'zone-verdict__name', VERDICT_TEXTS[verdict][language].name),
    element('p', 'zone-verdict__description', VERDICT_TEXTS[verdict][language].description),
  )
  box.append(swatch, body)
  return box
}

/** List of the rules that affect the label, with their conditions and notes. */
function rulesList(assessment: Assessment, language: Language): HTMLElement | null {
  if (assessment.effects.length === 0) return null
  const section = element('div', 'zone-panel__block')
  section.append(element('h3', 'zone-panel__subtitle', TEXTS[language].rules))
  const list = element('ul', 'zone-rules')
  for (const { rule, condition } of assessment.effects) {
    const item = element('li', 'zone-rules__item')
    item.append(element('p', 'zone-rules__rule', ruleText(rule, language)))
    if (condition) item.append(element('p', 'zone-rules__condition', CONDITION_TEXTS[condition][language]))
    if (rule.note) item.append(spanishText('zone-rules__note', rule.note))
    list.append(item)
  }
  section.append(list)
  return section
}

/** Facts about the zone and its data, as a description list. */
function factsList(zone: Zone, language: Language): HTMLElement {
  const texts = TEXTS[language]
  const facts: [string, string][] = [
    [texts.state, SANCTION_STATE_TEXTS[zone.sanctionState][language]],
    [texts.perimeter, zone.geometryPrecision === 'oficial' ? texts.official : texts.approximate],
    [texts.confidence, texts.confidenceValues[zone.confidence]],
  ]
  if (zone.verifiedOn) facts.push([texts.verified, formatDate(zone.verifiedOn, language)])
  const list = element('dl', 'zone-facts')
  for (const [term, value] of facts) {
    list.append(element('dt', 'zone-facts__term', term), element('dd', 'zone-facts__value', value))
  }
  return list
}

/** Controls returned by {@link createZonePanel}. */
export interface ZonePanel {
  /** Shows a zone, or hides the panel with `null`. */
  show(selection: ZoneSelection | null): void
  setLanguage(language: Language): void
}

/**
 * Connects the zone panel.
 *
 * @param panel The section that is shown when a zone is selected.
 * @param onClose Called when the visitor closes the panel.
 */
export function createZonePanel(panel: HTMLElement, onClose: () => void): ZonePanel {
  const title = panel.querySelector<HTMLElement>('.zone-panel__title') as HTMLElement
  const body = panel.querySelector<HTMLElement>('.zone-panel__body') as HTMLElement
  panel.querySelector('.zone-panel__close')?.addEventListener('click', onClose)
  let selection: ZoneSelection | null = null
  let language: Language = 'es'

  const render = (): void => {
    panel.hidden = selection === null
    if (!selection) return
    const { zone } = selection
    const texts = TEXTS[language]
    title.textContent = zone.name
    const blocks: (HTMLElement | null)[] = [
      zone.municipality !== zone.name ? element('p', 'zone-panel__municipality', zone.municipality) : null,
      verdictBox(selection, language),
      selection.assessment ? rulesList(selection.assessment, language) : null,
      factsList(zone, language),
    ]
    if (zone.summary) {
      const summary = element('div', 'zone-panel__block')
      summary.append(
        element('h3', 'zone-panel__subtitle', texts.summary + texts.spanishNote),
        spanishText('zone-panel__text', zone.summary),
      )
      blocks.push(summary)
    }
    if (zone.nextChange) {
      const change = element('div', 'zone-panel__block')
      change.append(
        element('h3', 'zone-panel__subtitle', `${texts.nextChange}: ${formatDate(zone.nextChange.date, language)}`),
        spanishText('zone-panel__text', zone.nextChange.description),
      )
      blocks.push(change)
    }
    if (zone.officialUrl) {
      const link = element('a', 'button zone-panel__link', texts.officialLink)
      link.href = zone.officialUrl
      link.target = '_blank'
      link.rel = 'noopener'
      blocks.push(link)
    }
    body.replaceChildren(...blocks.filter((block): block is HTMLElement => block !== null))
  }

  return {
    show(next) {
      const opened = next !== null && next.zone.id !== selection?.zone.id
      selection = next
      render()
      // Moving focus to the title announces the zone and, on narrow screens, scrolls to it.
      if (opened) title.focus()
    },
    setLanguage(next) {
      language = next
      render()
    },
  }
}
