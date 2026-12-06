/**
 * Origin and destination fields of the route planner.
 *
 * Each field searches addresses in Spain when Enter is pressed (Nominatim allows one
 * request per second, so there is no search while typing) and lists the results to
 * choose one; a single result is chosen directly. The button next to the field picks
 * the point by clicking the map instead. Editing the text of a chosen place clears it.
 */
import type { Language } from '../i18n/language'
import type { PointPicker } from '../map/point-picker'
import type { Geocoder, Place } from '../routing/nominatim-geocoder'
import type { LonLat } from '../routing/osrm-router'
import { ServiceError } from '../routing/service-error'
import { failureText, type ServiceFailure } from './service-texts'

/** The two ends of a route. */
export type RouteEnd = 'origin' | 'destination'

/** A chosen origin or destination. */
export interface ChosenPlace {
  name: string
  lonLat: LonLat
}

/** Controls returned by {@link createRouteForm}. */
export interface RouteForm {
  /** Empties both fields, without calling `onChange`. */
  clear(): void
  setLanguage(language: Language): void
}

/** What the line under a field says. */
type FieldStatus =
  | { kind: 'idle' }
  | { kind: 'short' }
  | { kind: 'searching' }
  | { kind: 'choose' }
  | { kind: 'picking' }
  | { kind: 'failed'; failure: ServiceFailure }

/** Shortest text worth sending to the search. */
const MIN_QUERY_LENGTH = 3

const PICKING: Record<RouteEnd, Record<Language, string>> = {
  origin: {
    es: 'Haz clic en el mapa para marcar el origen. Esc para cancelar.',
    en: 'Click the map to set the origin. Press Esc to cancel.',
  },
  destination: {
    es: 'Haz clic en el mapa para marcar el destino. Esc para cancelar.',
    en: 'Click the map to set the destination. Press Esc to cancel.',
  },
}

function statusText(end: RouteEnd, status: FieldStatus, language: Language): string {
  const en = language === 'en'
  switch (status.kind) {
    case 'idle':
      return ''
    case 'short':
      return en ? `Write at least ${MIN_QUERY_LENGTH} characters.` : `Escribe al menos ${MIN_QUERY_LENGTH} caracteres.`
    case 'searching':
      return en ? 'Searching…' : 'Buscando…'
    case 'choose':
      return en ? 'Choose one of the results:' : 'Elige uno de los resultados:'
    case 'picking':
      return PICKING[end][language]
    case 'failed':
      return failureText('search', status.failure, language)
  }
}

/** Name given to a point picked on the map: its coordinates, latitude first. */
function pointName([lon, lat]: LonLat): string {
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`
}

/**
 * Connects one field.
 *
 * @param form The field's `<form>`, marked with `data-end`.
 */
function createField(
  end: RouteEnd,
  form: HTMLFormElement,
  geocoder: Geocoder,
  picker: PointPicker,
  onChange: (end: RouteEnd, place: ChosenPlace | null) => void,
  getLanguage: () => Language,
) {
  const input = form.querySelector('input') as HTMLInputElement
  const pick = form.querySelector('.route-end__pick') as HTMLButtonElement
  const status = form.querySelector('.route-end__status') as HTMLElement
  const results = form.querySelector('.route-end__results') as HTMLElement
  let chosen: ChosenPlace | null = null
  let current: FieldStatus = { kind: 'idle' }
  let search = 0

  const show = (next: FieldStatus): void => {
    current = next
    status.textContent = statusText(end, next, getLanguage())
    status.dataset.state = next.kind
  }
  const hideResults = (): void => {
    results.replaceChildren()
    results.hidden = true
  }
  const choose = (place: ChosenPlace): void => {
    chosen = place
    input.value = place.name
    hideResults()
    show({ kind: 'idle' })
    onChange(end, place)
  }
  const listResults = (places: readonly Place[]): void => {
    results.replaceChildren(
      ...places.map((place) => {
        const item = document.createElement('li')
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'route-end__result'
        const name = document.createElement('strong')
        name.textContent = place.name
        const address = document.createElement('span')
        address.textContent = place.address
        button.append(name, address)
        button.addEventListener('click', () => {
          choose({ name: place.name, lonLat: place.lonLat })
          input.focus()
        })
        item.append(button)
        return item
      }),
    )
    results.hidden = false
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    void (async () => {
      const query = input.value.trim()
      if (chosen && query === chosen.name) return
      hideResults()
      if (query.length < MIN_QUERY_LENGTH) return show({ kind: 'short' })
      picker.cancel()
      const id = ++search
      show({ kind: 'searching' })
      try {
        const places = await geocoder.search(query, getLanguage())
        if (id !== search) return
        const [first] = places
        if (!first) return show({ kind: 'failed', failure: 'not_found' })
        if (places.length === 1) return choose({ name: first.name, lonLat: first.lonLat })
        listResults(places)
        show({ kind: 'choose' })
      } catch (error) {
        if (id !== search) return
        show({ kind: 'failed', failure: error instanceof ServiceError ? error.kind : 'unexpected' })
        if (!(error instanceof ServiceError)) console.error(error)
      }
    })()
  })

  input.addEventListener('input', () => {
    search++
    hideResults()
    if (current.kind !== 'picking') show({ kind: 'idle' })
    if (chosen && input.value.trim() !== chosen.name) {
      chosen = null
      onChange(end, null)
    }
  })

  pick.addEventListener('click', () => {
    if (pick.getAttribute('aria-pressed') === 'true') return picker.cancel()
    search++
    hideResults()
    pick.setAttribute('aria-pressed', 'true')
    show({ kind: 'picking' })
    picker.start((point) => {
      pick.setAttribute('aria-pressed', 'false')
      if (point) choose({ name: pointName(point), lonLat: point })
      else if (current.kind === 'picking') show({ kind: 'idle' })
    })
  })

  return {
    clear(): void {
      search++
      chosen = null
      input.value = ''
      hideResults()
      show({ kind: 'idle' })
    },
    refresh(): void {
      show(current)
    },
  }
}

/**
 * Connects the origin and destination fields.
 *
 * @param root Element containing a `<form data-end="origin">` and a `<form data-end="destination">`.
 * @param geocoder Address search.
 * @param picker Point picking on the map, shared by both fields.
 * @param onChange Called when a field gets a place, or loses it (`null`).
 */
export function createRouteForm(
  root: HTMLElement,
  geocoder: Geocoder,
  picker: PointPicker,
  onChange: (end: RouteEnd, place: ChosenPlace | null) => void,
): RouteForm {
  let language: Language = 'es'
  const fields = (['origin', 'destination'] as const).map((end) =>
    createField(end, root.querySelector(`form[data-end="${end}"]`) as HTMLFormElement, geocoder, picker, onChange, () => language),
  )
  return {
    clear() {
      picker.cancel()
      for (const field of fields) field.clear()
    },
    setLanguage(next) {
      language = next
      for (const field of fields) field.refresh()
    },
  }
}
