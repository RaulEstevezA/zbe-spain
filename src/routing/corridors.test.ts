import type { MultiPolygon } from 'geojson'
import { describe, expect, it } from 'vitest'
import { findCorridors, MIN_CORRIDOR_KM } from './corridors'

const KM_PER_DEGREE = 111.195

/** Rectangle zone between two longitudes and two latitudes. */
function box(id: string, west: number, east: number, south: number, north: number) {
  const geometry: MultiPolygon = {
    type: 'MultiPolygon',
    coordinates: [
      [
        [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ],
      ],
    ],
  }
  return { id, geometry }
}

const route = [
  [0, 0],
  [0.03, 0],
]
const whole = [{ fromKm: 0, toKm: 0.03 * KM_PER_DEGREE }]

describe('findCorridors', () => {
  // A road along the equator, excluded from a zone split into a northern and a southern half.
  const north = box('n', 0.01, 0.02, 0.0005, 0.01)
  const south = box('s', 0.01, 0.02, -0.01, -0.0005)

  it('finds the stretch with a zone on both sides', () => {
    const [corridor, ...rest] = findCorridors(route, whole, [north, south])
    expect(rest).toEqual([])
    expect(corridor?.fromKm).toBeCloseTo(0.01 * KM_PER_DEGREE, 1)
    expect(corridor?.toKm).toBeCloseTo(0.02 * KM_PER_DEGREE, 1)
  })

  it('ignores a road that only runs along one side of a zone', () => {
    expect(findCorridors(route, whole, [north])).toEqual([])
  })

  it('only looks inside the given ranges', () => {
    expect(findCorridors(route, [{ fromKm: 0, toKm: 0.5 }], [north, south])).toEqual([])
  })

  it('joins runs separated by a short gap, like a junction', () => {
    const gapped = [box('n1', 0.01, 0.014, 0.0005, 0.01), box('n2', 0.0142, 0.02, 0.0005, 0.01), south]
    expect(findCorridors(route, whole, gapped)).toHaveLength(1)
  })

  it('ignores very short runs', () => {
    const short = [box('n', 0.01, 0.01 + MIN_CORRIDOR_KM / 2 / KM_PER_DEGREE, 0.0005, 0.01), box('s', 0.01, 0.0101, -0.01, -0.0005)]
    expect(findCorridors(route, whole, short)).toEqual([])
  })
})
