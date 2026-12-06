/**
 * Road routes from OSRM (https://project-osrm.org), through its public demo server.
 *
 * The demo server allows requests from any origin and needs no key, but its usage
 * policy is for light use with attribution: the demo only asks for a route when the
 * visitor sets both points. The fetch function is a parameter for testing.
 */
import type { Position } from 'geojson'
import { fetchJson, ServiceError } from './service-error'

/** A point as `[longitude, latitude]`, the order OSRM and GeoJSON use. */
export type LonLat = [number, number]

/** A driving route. */
export interface Route {
  /** The route as `[longitude, latitude]` positions, from origin to destination. */
  coordinates: Position[]
  distanceKm: number
  durationMinutes: number
}

/** Base address of the OSRM public demo server, car profile. */
export const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving/'

/**
 * Builds the request address. Coordinates are rounded to 6 decimals (about 10 cm).
 *
 * @param from Origin.
 * @param to Destination.
 */
export function routeUrl(from: LonLat, to: LonLat): URL {
  const point = ([lon, lat]: LonLat) => `${lon.toFixed(6)},${lat.toFixed(6)}`
  const url = new URL(`${point(from)};${point(to)}`, OSRM_BASE_URL)
  url.searchParams.set('overview', 'full')
  url.searchParams.set('geometries', 'geojson')
  return url
}

/**
 * Reads the first route of an OSRM response.
 *
 * @throws {ServiceError} `not_found` when there is no road route, `format` when the body is unexpected.
 */
export function parseRoute(body: unknown): Route {
  const data = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  if (data.code === 'NoRoute' || data.code === 'NoSegment')
    throw new ServiceError('not_found', 'There is no road route between the points.')
  const route = Array.isArray(data.routes) ? (data.routes[0] as Record<string, unknown> | undefined) : undefined
  const geometry = route?.geometry as { coordinates?: unknown } | undefined
  const coordinates = geometry?.coordinates
  if (
    data.code !== 'Ok' ||
    typeof route?.distance !== 'number' ||
    typeof route.duration !== 'number' ||
    !Array.isArray(coordinates) ||
    coordinates.length < 2
  ) {
    throw new ServiceError('format', 'OSRM did not return a usable route.')
  }
  return { coordinates: coordinates as Position[], distanceKm: route.distance / 1000, durationMinutes: route.duration / 60 }
}

/**
 * Asks OSRM for the driving route between two points.
 *
 * @param from Origin.
 * @param to Destination.
 * @param fetchFn The fetch implementation.
 * @param online Whether the browser reports a connection.
 * @throws {ServiceError} When the route cannot be obtained.
 */
export async function findRoute(from: LonLat, to: LonLat, fetchFn: typeof fetch = fetch, online = navigator.onLine): Promise<Route> {
  return parseRoute(await fetchJson(fetchFn, routeUrl(from, to), online))
}
