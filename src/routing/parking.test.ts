import type { MultiPolygon } from 'geojson'
import { describe, expect, it } from 'vitest'
import { chooseParkings, MAX_SEARCHES, parkingSearchCentres, parkingSearchUrl, parseParkings, type Parking } from './parking'
import type { RouteCheck } from './route-check'

const parking = (id: string, lon: number, overrides: Partial<Parking> = {}): Parking => ({
  id,
  name: null,
  lonLat: [lon, 0],
  kind: 'surface',
  fee: null,
  capacity: null,
  access: null,
  ...overrides,
})

describe('parkingSearchUrl', () => {
  it('asks for car parks inside a square around the point', () => {
    const url = parkingSearchUrl([-3.7, 40.4], 2, 'es')
    expect(url.searchParams.get('q')).toBe('[amenity=parking]')
    expect(url.searchParams.get('bounded')).toBe('1')
    expect(url.searchParams.get('extratags')).toBe('1')
    const [west, north, east, south] = (url.searchParams.get('viewbox') ?? '').split(',').map(Number)
    expect(north! - south!).toBeCloseTo(4 / 111.32, 3)
    expect(west).toBeLessThan(-3.7)
    expect(east).toBeGreaterThan(-3.7)
  })
})

describe('parseParkings', () => {
  it('reads the kind, fee, capacity and access from the tags', () => {
    const [first, second] = parseParkings([
      {
        osm_type: 'way',
        osm_id: 1,
        name: 'Estación',
        lat: '40.4',
        lon: '-3.6',
        extratags: { park_ride: 'train', fee: 'no', capacity: '120', access: 'yes' },
      },
      { osm_type: 'node', osm_id: 2, name: '', lat: '40.5', lon: '-3.5', extratags: { parking: 'underground', fee: 'yes' } },
      { osm_type: 'node', osm_id: 3, lat: 'x', lon: '-3.5' },
    ])
    expect(first).toEqual({
      id: 'way/1',
      name: 'Estación',
      lonLat: [-3.6, 40.4],
      kind: 'park_ride',
      fee: false,
      capacity: 120,
      access: 'yes',
    })
    expect(second).toMatchObject({ id: 'node/2', name: null, kind: 'underground', fee: true, capacity: null, access: null })
  })

  it('rejects an answer that is not a list', () => {
    expect(() => parseParkings({ error: 'x' })).toThrow()
  })
})

describe('chooseParkings', () => {
  const zone: { geometry: MultiPolygon } = {
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [0.5, -1],
            [1, -1],
            [1, 1],
            [0.5, 1],
            [0.5, -1],
          ],
        ],
      ],
    },
  }

  it('keeps public car parks outside the zones, closest first', () => {
    const chosen = chooseParkings(
      [
        parking('far', 0.03),
        parking('inside', 0.6),
        parking('private', 0.001, { access: 'private' }),
        parking('customers', 0.001, { access: 'customers' }),
        parking('near', 0.01, { access: 'yes' }),
        parking('near', 0.01),
      ],
      [0, 0],
      [zone],
    )
    expect(chosen.map((option) => option.id)).toEqual(['near', 'far'])
    expect(chosen[0]?.distanceKm).toBeCloseTo(1.11, 1)
  })

  it('puts park and ride ahead of a slightly closer car park', () => {
    const chosen = chooseParkings([parking('plain', 0.01), parking('ride', 0.013, { kind: 'park_ride' })], [0, 0], [])
    expect(chosen.map((option) => option.id)).toEqual(['ride', 'plain'])
  })
})

describe('parkingSearchCentres', () => {
  const KM = 111.195
  const coordinates = [
    [0, 0],
    [1, 0],
  ]
  const check = (stopKm: number, corridors: RouteCheck['corridors'] = []): RouteCheck => ({
    outcome: 'cut',
    totalKm: KM,
    stretches: [],
    startsInside: null,
    entry: { zoneId: 'z', km: stopKm + 0.03, point: [(stopKm + 0.03) / KM, 0] },
    stop: { km: stopKm, point: [stopKm / KM, 0] },
    corridors,
  })

  it('starts at the stop point and moves back along the route', () => {
    const centres = parkingSearchCentres(coordinates, check(50))
    expect(centres).toHaveLength(MAX_SEARCHES)
    expect(centres[0]?.[0]).toBeCloseTo(50 / KM, 5)
    expect(centres[1]?.[0]).toBeCloseTo(47 / KM, 3)
  })

  it('jumps to the start of the corridor that leads to the stop', () => {
    const centres = parkingSearchCentres(coordinates, check(50, [{ zoneId: 'z', fromKm: 42, toKm: 50.03 }]))
    expect(centres[1]?.[0]).toBeCloseTo(42 / KM, 3)
    expect(centres[2]?.[0]).toBeCloseTo(39 / KM, 3)
  })

  it('does not search back beyond the start of the route', () => {
    expect(parkingSearchCentres(coordinates, check(4))).toHaveLength(2)
  })

  it('has nothing to search without a stop point', () => {
    expect(parkingSearchCentres(coordinates, { ...check(10), stop: null, entry: null })).toEqual([])
  })
})
