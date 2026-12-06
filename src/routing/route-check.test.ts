/**
 * Tests for checking a route against forbidden zones.
 * Shapes are squares on the equator, where one degree of longitude is about 111.2 km.
 */
import type { MultiPolygon, Position } from 'geojson'
import { describe, expect, it } from 'vitest'
import { checkRoute, STOP_BEFORE_KM, zonesCrossed, type ForbiddenZone } from './route-check'

const KM_PER_DEGREE = 111.195

/** Square zone from `west` to `east` degrees of longitude, 1 degree tall, with optional holes and group. */
function square(id: string, west: number, east: number, holes: Position[][] = [], group?: string): ForbiddenZone {
  const ring: Position[] = [
    [west, -0.5],
    [east, -0.5],
    [east, 0.5],
    [west, 0.5],
    [west, -0.5],
  ]
  const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates: [[ring, ...holes]] }
  return { id, geometry, group }
}

/** Straight route along the equator. */
const route = (from: number, to: number): Position[] => [
  [from, 0],
  [to, 0],
]

const kinds = (result: ReturnType<typeof checkRoute>) => result.stretches.map((stretch) => stretch.kind)

describe('checkRoute', () => {
  it('keeps a route clear when it does not reach any zone', () => {
    const result = checkRoute(route(0, 0.9), [square('a', 1, 2)])
    expect(result.outcome).toBe('clear')
    expect(kinds(result)).toEqual(['allowed'])
    expect(result.entry).toBeNull()
    expect(result.stop).toBeNull()
  })

  it('cuts at the first entry and stops just before it', () => {
    const result = checkRoute(route(0, 3), [square('a', 1, 2)])
    expect(result.outcome).toBe('cut')
    expect(result.entry?.zoneId).toBe('a')
    expect(result.entry?.km).toBeCloseTo(KM_PER_DEGREE, 0)
    expect(result.stop?.km).toBeCloseTo((result.entry?.km ?? 0) - STOP_BEFORE_KM, 5)
    expect(result.stop?.point[0]).toBeLessThan(1)
    // Only the part inside the zone is restricted: after leaving it the route is allowed again.
    expect(kinds(result)).toEqual(['allowed', 'restricted', 'allowed'])
    expect(result.stretches[1]?.toKm).toBeCloseTo(KM_PER_DEGREE * 2, 0)
  })

  it('cuts a route whose destination is inside a zone', () => {
    const result = checkRoute(route(0, 1.5), [square('a', 1, 2)])
    expect(result.entry?.km).toBeCloseTo(KM_PER_DEGREE, 0)
    expect(kinds(result)).toEqual(['allowed', 'restricted'])
  })

  it('stops before the first of several zones', () => {
    const result = checkRoute(route(0, 5), [square('far', 3, 4), square('near', 1, 2)])
    expect(result.entry?.zoneId).toBe('near')
  })

  it('marks the way out when the route starts inside a zone', () => {
    const result = checkRoute(route(1.5, 3), [square('a', 1, 2)])
    expect(result.outcome).toBe('cut')
    expect(result.startsInside?.zoneId).toBe('a')
    expect(result.startsInside?.exitKm).toBeCloseTo(KM_PER_DEGREE / 2, 0)
    expect(result.entry).toBeNull()
    expect(kinds(result)).toEqual(['restricted', 'allowed'])
  })

  it('after leaving the starting zone, stops before the next one', () => {
    const result = checkRoute(route(1.5, 3.5), [square('a', 1, 2), square('b', 3, 4)])
    expect(result.startsInside?.zoneId).toBe('a')
    expect(result.entry?.zoneId).toBe('b')
    expect(result.entry?.km).toBeCloseTo(KM_PER_DEGREE * 1.5, 0)
    expect(kinds(result)).toEqual(['restricted', 'allowed', 'restricted'])
  })

  it('does not stop before the starting zone when the way out crosses it again', () => {
    // Starts in a, leaves it, crosses a again and goes on to c.
    const result = checkRoute(route(1.5, 5.5), [square('a', 1, 2), square('a2', 2.5, 3, [], 'a'), square('c', 5, 6)])
    expect(result.startsInside?.zoneId).toBe('a')
    expect(result.startsInside?.exitKm).toBeCloseTo(KM_PER_DEGREE * 1.5, 0)
    expect(result.entry?.zoneId).toBe('c')
    expect(kinds(result)).toEqual(['restricted', 'allowed', 'restricted', 'allowed', 'restricted'])
  })

  it('counts another municipality next to the start as an entry', () => {
    const result = checkRoute(route(1.5, 3.5), [square('a', 1, 2, [], 'x'), square('b', 3, 4, [], 'y')])
    expect(result.entry?.zoneId).toBe('b')
  })

  it('stays restricted when the route starts and ends in the same zone', () => {
    const result = checkRoute(route(1.2, 1.8), [square('a', 1, 2)])
    expect(result.outcome).toBe('cut')
    expect(result.startsInside?.exitKm).toBeCloseTo(result.totalKm, 5)
    expect(kinds(result)).toEqual(['restricted'])
  })

  it('marks the corridor between two zones and lets the route through', () => {
    const north = square('n', 1, 2)
    const south = square('s', 1, 2)
    // Both halves leave a 0.002° road along the equator.
    north.geometry.coordinates = [
      [
        [
          [1, 0.001],
          [2, 0.001],
          [2, 0.5],
          [1, 0.5],
          [1, 0.001],
        ],
      ],
    ]
    south.geometry.coordinates = [
      [
        [
          [1, -0.5],
          [2, -0.5],
          [2, -0.001],
          [1, -0.001],
          [1, -0.5],
        ],
      ],
    ]
    const result = checkRoute(route(0, 3), [north, south])
    expect(result.outcome).toBe('clear')
    expect(kinds(result)).toEqual(['allowed', 'corridor', 'allowed'])
    expect(result.corridors[0]?.fromKm).toBeCloseTo(KM_PER_DEGREE, 0)
  })

  it('does not count a route that only touches a corner', () => {
    const corner: Position[] = [
      [0, 1.5],
      [1, 0.5],
      [0, -0.5],
    ]
    expect(checkRoute(corner, [square('a', 1, 2)]).outcome).toBe('clear')
  })

  it('treats a hole in a zone as outside', () => {
    const hole: Position[] = [
      [1.4, -0.2],
      [1.4, 0.2],
      [1.6, 0.2],
      [1.6, -0.2],
      [1.4, -0.2],
    ]
    const result = checkRoute(route(1.5, 1.55), [square('a', 1, 2, [hole])])
    expect(result.outcome).toBe('clear')
    const leaving = checkRoute(route(1.5, 3), [square('a', 1, 2, [hole])])
    expect(leaving.entry?.km).toBeCloseTo(KM_PER_DEGREE * 0.1, 0)
  })
})

describe('zonesCrossed', () => {
  const zones = [square('a', 1, 2), square('b', 3, 4), square('c', 5, 6)]

  it('finds the zones the route enters, starts in or runs inside', () => {
    expect(zonesCrossed(route(0, 3.5), zones)).toEqual(['a', 'b'])
    expect(zonesCrossed(route(5.2, 5.8), zones)).toEqual(['c'])
  })

  it('finds nothing when the route stays out of every zone', () => {
    expect(zonesCrossed(route(2.2, 2.8), zones)).toEqual([])
  })
})
