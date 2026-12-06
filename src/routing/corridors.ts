/**
 * Corridors: stretches of a route that are outside every forbidden zone but have a zone
 * on both sides, such as a motorway the city excludes from its zone (in Madrid, the A-3
 * up to the M-40). They show that the road can be driven although it crosses the zone.
 *
 * Method: along the allowed stretches, every {@link SAMPLE_KM} the route is probed a few
 * metres to each side, perpendicular to its direction. A sample with a forbidden zone on
 * both sides at the same distance belongs to a corridor; neighbouring samples are joined,
 * across short gaps such as junctions.
 */
import bbox from '@turf/bbox'
import bearing from '@turf/bearing'
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import destination from '@turf/destination'
import distance from '@turf/distance'
import type { BBox, MultiPolygon, Position } from 'geojson'

/** A zone to look for corridors in. */
export interface CorridorZone {
  id: string
  geometry: MultiPolygon
}

/** A corridor found along the route. */
export interface Corridor {
  /** One of the zones on its sides. */
  zoneId: string
  fromKm: number
  toKm: number
}

/** Distance between samples along the route. */
export const SAMPLE_KM = 0.04
/** Distances probed to each side: excluded roads range from a lane to a wide motorway. */
const SIDE_KM = [0.03, 0.08, 0.2]
/** Shorter runs are ignored: a bridge or a junction next to a zone is not a corridor. */
export const MIN_CORRIDOR_KM = 0.15
/** Runs closer than this are one corridor: junctions widen the gap between zones for a moment. */
export const MAX_GAP_KM = 0.6
/** Zone boxes are widened by this many degrees (about 300 m) before probing. */
export const BOX_MARGIN = 0.003

const inBox = ([lon = 0, lat = 0]: Position, box: BBox): boolean =>
  lon >= box[0] - BOX_MARGIN && lon <= box[2] + BOX_MARGIN && lat >= box[1] - BOX_MARGIN && lat <= box[3] + BOX_MARGIN

/**
 * Finds the corridors of a route.
 *
 * @param coordinates The route as `[longitude, latitude]` positions.
 * @param ranges Parts of the route outside every forbidden zone, in kilometres along it.
 * @param zones The forbidden zones.
 * @returns The corridors, in route order.
 */
export function findCorridors(
  coordinates: readonly Position[],
  ranges: readonly { fromKm: number; toKm: number }[],
  zones: readonly CorridorZone[],
): Corridor[] {
  const boxed = zones.map((zone) => ({ zone, box: bbox(zone.geometry) }))
  const samples: { km: number; zoneId: string }[] = []
  let startKm = 0
  let nextKm = 0

  for (let index = 1; index < coordinates.length; index++) {
    const from = coordinates[index - 1] as Position
    const to = coordinates[index] as Position
    const lengthKm = distance(from, to)
    const direction = bearing(from, to)
    for (; nextKm <= startKm + lengthKm; nextKm += SAMPLE_KM) {
      const range = ranges.find((item) => nextKm > item.fromKm && nextKm < item.toKm)
      if (!range) continue
      const point = destination(from, nextKm - startKm, direction).geometry.coordinates
      const near = boxed.filter(({ box }) => inBox(point, box)).map(({ zone }) => zone)
      if (near.length === 0) continue
      const zoneAt = (side: number, km: number) =>
        near.find((zone) => booleanPointInPolygon(destination(point, km, direction + side).geometry.coordinates, zone.geometry))
      for (const km of SIDE_KM) {
        const left = zoneAt(-90, km)
        if (left && zoneAt(90, km)) {
          samples.push({ km: nextKm, zoneId: left.id })
          break
        }
      }
    }
    startKm += lengthKm
  }

  const corridors: (Corridor & { range: unknown })[] = []
  for (const sample of samples) {
    const last = corridors.at(-1)
    const range = ranges.find((item) => sample.km > item.fromKm && sample.km < item.toKm)
    if (!range) continue
    // A corridor that reaches the end of its range within a sample runs up to that end,
    // which is usually the boundary where the route enters a zone.
    const fromKm = sample.km - range.fromKm < SAMPLE_KM ? range.fromKm : sample.km - SAMPLE_KM / 2
    const toKm = range.toKm - sample.km < SAMPLE_KM ? range.toKm : sample.km + SAMPLE_KM / 2
    if (last && last.range === range && fromKm - last.toKm < MAX_GAP_KM) last.toKm = toKm
    else corridors.push({ zoneId: sample.zoneId, fromKm, toKm, range })
  }
  return corridors
    .filter((corridor) => corridor.toKm - corridor.fromKm >= MIN_CORRIDOR_KM)
    .map(({ zoneId, fromKm, toKm }) => ({ zoneId, fromKm, toKm }))
}
