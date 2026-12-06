/**
 * Address search in Spain with Nominatim (https://nominatim.org), the OpenStreetMap
 * search service.
 *
 * Its usage policy allows at most one request per second and forbids searching while
 * the visitor types, so the demo searches only when a form is sent, and this module
 * waits when two searches come closer than a second. The car park search (parking.ts)
 * goes through the same throttle with `request`. The clock and the wait are
 * parameters so the throttle can be tested without waiting.
 */
import type { Language } from '../i18n/language'
import type { LonLat } from './osrm-router'
import { fetchJson, ServiceError } from './service-error'

/** A place found by the search. */
export interface Place {
  /** Short name for the field: the first parts of the address. */
  name: string
  /** Complete address, for the list of results. */
  address: string
  lonLat: LonLat
}

/** Base address of the public Nominatim search. */
export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search'

/** Most results shown for one search. */
const MAX_RESULTS = 5

/** Shortest time between two requests, from the Nominatim usage policy. */
const MIN_INTERVAL_MS = 1000

/**
 * Builds the search address, limited to Spain.
 *
 * @param query Text written by the visitor.
 * @param language Language of the place names in the answer.
 */
export function searchUrl(query: string, language: Language): URL {
  const url = new URL(NOMINATIM_SEARCH_URL)
  url.searchParams.set('q', query)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('countrycodes', 'es')
  url.searchParams.set('limit', String(MAX_RESULTS))
  url.searchParams.set('accept-language', language)
  return url
}

/**
 * Reads the places of a Nominatim answer. Entries without valid coordinates are left out.
 *
 * @throws {ServiceError} `format` when the answer is not a list.
 */
export function parsePlaces(body: unknown): Place[] {
  if (!Array.isArray(body)) throw new ServiceError('format', 'Nominatim did not return a list.')
  return body.flatMap((entry: Record<string, unknown>) => {
    const lon = Number(entry?.lon)
    const lat = Number(entry?.lat)
    const address = typeof entry?.display_name === 'string' ? entry.display_name : ''
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || address === '') return []
    return [{ name: address.split(', ').slice(0, 3).join(', '), address, lonLat: [lon, lat] as LonLat }]
  })
}

/** Searches places by text. */
export interface Geocoder {
  /**
   * @param query Text written by the visitor.
   * @param language Language of the place names.
   * @returns Up to five places, best match first; empty when nothing is found.
   * @throws {ServiceError} When the search fails.
   */
  search(query: string, language: Language): Promise<Place[]>
  /**
   * Sends any other Nominatim request through the same throttle.
   *
   * @param url A Nominatim address.
   * @returns The parsed JSON answer.
   * @throws {ServiceError} When the request fails.
   */
  request(url: URL): Promise<unknown>
}

/**
 * Creates the geocoder.
 *
 * @param fetchFn The fetch implementation.
 * @param now Current time in milliseconds, normally `Date.now`.
 * @param wait Waits a number of milliseconds.
 * @param online Tells whether the browser reports a connection.
 */
export function createGeocoder(
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  online: () => boolean = () => navigator.onLine,
): Geocoder {
  let nextAllowed = 0
  const request = async (url: URL): Promise<unknown> => {
    const delay = nextAllowed - now()
    nextAllowed = Math.max(now(), nextAllowed) + MIN_INTERVAL_MS
    if (delay > 0) await wait(delay)
    return fetchJson(fetchFn, url, online())
  }
  return {
    async search(query, language) {
      return parsePlaces(await request(searchUrl(query, language)))
    },
    request,
  }
}
