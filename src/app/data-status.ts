/**
 * Status line of the zone data: loading, loaded (with count and date) or failed.
 *
 * A failure always says what happened and what to do, and shows the retry button.
 * The texts are rebuilt on every language change from the last state.
 */
import { LOCALES, type Language } from '../i18n/language'
import type { ZoneLoadErrorKind } from '../zones/atlas-zbe-source'
import type { ZoneDataset } from '../zones/zone'

/** What the status line shows. */
export type DataState =
  { kind: 'loading' } | { kind: 'loaded'; data: ZoneDataset } | { kind: 'failed'; reason: ZoneLoadErrorKind | 'unexpected' }

/** Explanation of each failure, with what the visitor can do. */
const FAILURES: Record<ZoneLoadErrorKind | 'unexpected', Record<Language, string>> = {
  offline: {
    es: 'No hay conexión a Internet. Conéctate y vuelve a intentarlo.',
    en: 'There is no internet connection. Connect and try again.',
  },
  timeout: {
    es: 'Atlas ZBE ha tardado demasiado en responder. Vuelve a intentarlo.',
    en: 'Atlas ZBE took too long to respond. Try again.',
  },
  network: {
    es: 'No se ha podido conectar con Atlas ZBE. Vuelve a intentarlo en unos minutos.',
    en: 'Could not connect to Atlas ZBE. Try again in a few minutes.',
  },
  http: {
    es: 'Atlas ZBE no está disponible ahora mismo. Vuelve a intentarlo en unos minutos.',
    en: 'Atlas ZBE is not available right now. Try again in a few minutes.',
  },
  format: {
    es: 'Los datos de Atlas ZBE han cambiado de formato y la demo no puede leerlos.',
    en: 'The Atlas ZBE data has changed format and the demo cannot read it.',
  },
  unexpected: {
    es: 'Ha ocurrido un error inesperado al cargar las zonas. Recarga la página.',
    en: 'An unexpected error occurred while loading the zones. Reload the page.',
  },
}

/**
 * Builds the status text.
 *
 * @param state What happened with the data.
 * @param language The page language.
 */
function statusText(state: DataState, language: Language): string {
  if (state.kind === 'loading') return language === 'en' ? 'Loading zones from Atlas ZBE…' : 'Cargando zonas de Atlas ZBE…'
  if (state.kind === 'failed') return FAILURES[state.reason][language]

  const { zones, generatedAt, skipped } = state.data
  const count = new Intl.NumberFormat(LOCALES[language]).format(zones.length)
  const date = generatedAt ? new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long' }).format(new Date(generatedAt)) : null
  const parts =
    language === 'en'
      ? [`${count} ${zones.length === 1 ? 'zone' : 'zones'}`, date ? `data from ${date}` : null]
      : [`${count} ${zones.length === 1 ? 'zona' : 'zonas'}`, date ? `datos del ${date}` : null]
  if (skipped > 0) {
    parts.push(language === 'en' ? `${skipped} could not be read` : `${skipped} sin poder leerse`)
  }
  return parts.filter(Boolean).join(' · ')
}

/** Controls returned by {@link createDataStatus}. */
export interface DataStatus {
  show(state: DataState): void
  setLanguage(language: Language): void
}

/**
 * Connects the status line and its retry button.
 *
 * @param line Element with `role="status"` that receives the text.
 * @param retry Button shown only after a failure.
 * @param onRetry Called when the visitor presses the retry button.
 */
export function createDataStatus(line: HTMLElement, retry: HTMLButtonElement, onRetry: () => void): DataStatus {
  let state: DataState = { kind: 'loading' }
  let language: Language = 'es'
  retry.addEventListener('click', onRetry)

  const render = (): void => {
    line.textContent = statusText(state, language)
    line.dataset.state = state.kind
    // A failure is announced at once; the other states are polite updates.
    line.setAttribute('role', state.kind === 'failed' ? 'alert' : 'status')
    retry.hidden = state.kind !== 'failed' || state.reason === 'format' || state.reason === 'unexpected'
  }

  return {
    show(next) {
      state = next
      render()
    },
    setLanguage(next) {
      language = next
      render()
    },
  }
}
