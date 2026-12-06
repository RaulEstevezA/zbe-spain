/**
 * Car parks near the point where a route must stop, from OpenStreetMap through
 * Nominatim (special query `[amenity=parking]` inside a box).
 *
 * Only car parks open to the public and outside every forbidden zone are offered. They
 * are suggestions to look at, not checked places: OpenStreetMap may lack or have outdated
 * prices, hours or access rules.
 *
 * The search starts around the stop point. When the stop is at the end of a corridor
 * (an excluded motorway inside a zone), everything around it is usually inside the zone,
 * so the search then moves back along the route: to where the corridor begins and then
 * in steps of {@link STEP_BACK_KM}.
 */
import along from '@turf/along'
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import distance from '@turf/distance'
import { lineString } from '@turf/helpers'
import type { MultiPolygon, Position } from 'geojson'
import type { Language } from '../i18n/language'
import { NOMINATIM_SEARCH_URL, type Geocoder } from './nominatim-geocoder'
import type { LonLat } from './osrm-router'
import type { RouteCheck } from './route-check'
import { ServiceError } from './service-error'

/** Kind of car park, from the OpenStreetMap tags `park_ride` and `parking`. */
export type ParkingKind = 'park_ride' | 'underground' | 'multi_storey' | 'surface' | 'street' | 'other'

/** A car park found near the stop point. */
export interface Parking {
  /** OpenStreetMap object, such as `way/123`. */
  id: string
  name: string | null
  lonLat: LonLat
  kind: ParkingKind
  /** `true` when it charges, `false` when free, `null` when unknown. */
  fee: boolean | null
  capacity: number | null
  /** The `access` tag, or `null` when not tagged. */
  access: string | null
}

/** A car park chosen for the visitor, with its distance to the stop point. */
export interface ParkingOption extends Parking {
  distanceKm: number
}

/** Half the side of the square searched around each point. */
export const PARKING_RADIUS_KM = 1.5
/** Distance between the searches that move back along the route. */
export const STEP_BACK_KM = 3
/** Most searches for one stop point (Nominatim allows one per second). */
export const MAX_SEARCHES = 4
/** A corridor that ends closer than this to the entry leads to the zone. */
const CORRIDOR_REACH_KM = 0.1

/** Most results Nominatim gives for one search. */
const MAX_RESULTS = 40

/** `access` values that let anyone park. Untagged car parks are offered too. */
const PUBLIC_ACCESS = new Set(['yes', 'public', 'permissive', 'destination'])

/** Kilometres per degree of latitude. */
const KM_PER_DEGREE = 111.32

/**
 * Builds the search address for the car parks within a square around a point.
 *
 * @param center The point to search around.
 * @param radiusKm Half the side of the square.
 * @param language Language of the names in the answer.
 */
export function parkingSearchUrl([lon, lat]: LonLat, radiusKm: number, language: Language): URL {
  const dLat = radiusKm / KM_PER_DEGREE
  const dLon = radiusKm / (KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180))
  const url = new URL(NOMINATIM_SEARCH_URL)
  url.searchParams.set('q', '[amenity=parking]')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('viewbox', [lon - dLon, lat + dLat, lon + dLon, lat - dLat].map((value) => value.toFixed(5)).join(','))
  url.searchParams.set('bounded', '1')
  url.searchParams.set('limit', String(MAX_RESULTS))
  url.searchParams.set('extratags', '1')
  url.searchParams.set('accept-language', language)
  return url
}

function parkingKind(tags: Record<string, unknown>): ParkingKind {
  if (tags.park_ride !== undefined && tags.park_ride !== 'no') return 'park_ride'
  switch (tags.parking) {
    case 'underground':
      return 'underground'
    case 'multi-storey':
      return 'multi_storey'
    case 'surface':
      return 'surface'
    case 'street_side':
    case 'lane':
    case 'on_street':
      return 'street'
    default:
      return 'other'
  }
}

/**
 * Reads the car parks of a Nominatim answer. Entries without valid coordinates are left out.
 *
 * @throws {ServiceError} `format` when the answer is not a list.
 */
export function parseParkings(body: unknown): Parking[] {
  if (!Array.isArray(body)) throw new ServiceError('format', 'Nominatim did not return a list.')
  return body.flatMap((entry: Record<string, unknown>) => {
    const lon = Number(entry?.lon)
    const lat = Number(entry?.lat)
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return []
    const tags = (typeof entry.extratags === 'object' && entry.extratags !== null ? entry.extratags : {}) as Record<string, unknown>
    const capacity = Number.parseInt(String(tags.capacity ?? ''), 10)
    return [
      {
        id: `${String(entry.osm_type)}/${String(entry.osm_id)}`,
        name: typeof entry.name === 'string' && entry.name.trim() !== '' ? entry.name.trim() : null,
        lonLat: [lon, lat] as LonLat,
        kind: parkingKind(tags),
        fee: tags.fee === 'no' ? false : tags.fee === undefined ? null : true,
        capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : null,
        access: typeof tags.access === 'string' ? tags.access : null,
      },
    ]
  })
}

/**
 * Searches the car parks within a square around a point.
 *
 * @param geocoder The Nominatim client, whose throttle the search shares.
 * @param center The point to search around.
 * @param radiusKm Half the side of the square.
 * @param language Language of the names.
 * @throws {ServiceError} When the search fails.
 */
export async function searchParkings(geocoder: Geocoder, center: LonLat, radiusKm: number, language: Language): Promise<Parking[]> {
  return parseParkings(await geocoder.request(parkingSearchUrl(center, radiusKm, language)))
}

/**
 * Chooses the car parks to offer: open to the public, outside every forbidden zone and
 * closest to the stop point, park and ride first among those at a similar distance.
 *
 * @param parkings Car parks found, possibly repeated across searches.
 * @param stop The point where the route must stop.
 * @param zones The forbidden zones.
 * @param limit Most car parks to offer.
 */
export function chooseParkings(
  parkings: readonly Parking[],
  stop: LonLat,
  zones: readonly { geometry: MultiPolygon }[],
  limit = 5,
): ParkingOption[] {
  const seen = new Set<string>()
  return parkings
    .filter((parking) => {
      if (seen.has(parking.id)) return false
      seen.add(parking.id)
      return parking.access === null || PUBLIC_ACCESS.has(parking.access)
    })
    .filter((parking) => !zones.some((zone) => booleanPointInPolygon(parking.lonLat, zone.geometry)))
    .map((parking) => ({ ...parking, distanceKm: distance(stop, parking.lonLat) }))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, limit)
}

/** Sorting value: the distance, with park and ride counted as half a kilometre closer. */
const rank = (option: ParkingOption): number => option.distanceKm - (option.kind === 'park_ride' ? 0.5 : 0)

/**
 * Points to search car parks around, in order: the stop point, the start of the corridor
 * that leads to it, if any, and then further back along the route.
 *
 * @param coordinates The route as `[longitude, latitude]` positions.
 * @param check The check of that route. Without a stop point there is nothing to search.
 */
export function parkingSearchCentres(coordinates: Position[], check: RouteCheck): LonLat[] {
  if (!check.stop || !check.entry) return []
  const route = lineString(coordinates)
  const at = (km: number): LonLat => along(route, km).geometry.coordinates as LonLat
  const centres: LonLat[] = [check.stop.point as LonLat]
  // Corridors that lead to the entry, joined back to back.
  let backKm = check.stop.km
  for (const corridor of [...check.corridors].reverse()) {
    if (corridor.toKm <= backKm + CORRIDOR_REACH_KM && corridor.toKm >= backKm - CORRIDOR_REACH_KM - 1) backKm = corridor.fromKm
  }
  const earliestKm = check.startsInside?.exitKm ?? 0
  if (backKm < check.stop.km - PARKING_RADIUS_KM) centres.push(at(backKm))
  for (let km = backKm - STEP_BACK_KM; km >= earliestKm && centres.length < MAX_SEARCHES; km -= STEP_BACK_KM) centres.push(at(km))
  return centres
}
