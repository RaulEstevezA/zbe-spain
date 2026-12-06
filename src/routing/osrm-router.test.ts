/** Tests for reading OSRM routes, with a fake fetch instead of the network. */
import { describe, expect, it } from 'vitest'
import { findRoute, parseRoute, routeUrl } from './osrm-router'
import { ServiceError } from './service-error'

const OK = {
  code: 'Ok',
  routes: [
    {
      distance: 4523.4,
      duration: 600,
      geometry: {
        type: 'LineString',
        coordinates: [
          [-3.7038, 40.4168],
          [-3.6883, 40.453],
        ],
      },
    },
  ],
}

const respond = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('OSRM router', () => {
  it('builds the request with longitude first', () => {
    const url = routeUrl([-3.7038, 40.4168], [-3.6883, 40.453])
    expect(url.pathname).toBe('/route/v1/driving/-3.703800,40.416800;-3.688300,40.453000')
    expect(url.searchParams.get('geometries')).toBe('geojson')
    expect(url.searchParams.get('overview')).toBe('full')
  })

  it('reads the route, its distance and its duration', () => {
    expect(parseRoute(OK)).toEqual({ coordinates: OK.routes[0]?.geometry.coordinates, distanceKm: 4.5234, durationMinutes: 10 })
  })

  it('reports when there is no road between the points', async () => {
    const error = await findRoute([0, 0], [1, 1], respond({ code: 'NoRoute' }, 400), true).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ServiceError)
    expect((error as ServiceError).kind).toBe('not_found')
  })

  it('reports rate limits, server errors and unexpected bodies', async () => {
    const kind = (fetchFn: typeof fetch) => findRoute([0, 0], [1, 1], fetchFn, true).catch((caught: ServiceError) => caught.kind)
    expect(await kind(respond({}, 429))).toBe('rate_limit')
    expect(await kind(respond({}, 502))).toBe('http')
    expect(await kind(respond({ code: 'Ok', routes: [] }))).toBe('format')
    expect(await findRoute([0, 0], [1, 1], respond(OK), false).catch((caught: ServiceError) => caught.kind)).toBe('offline')
  })
})
