/**
 * Checks a route against the zones the chosen label cannot enter.
 *
 * Method: every point where the route crosses a zone boundary splits it into stretches,
 * and the middle of each stretch is tested to know whether that stretch is inside a zone.
 * Testing whole stretches, instead of each crossing, handles routes that start inside a
 * zone, that only touch a boundary without entering, or that cross several zones.
 *
 * The result splits the route into stretches the visitor may drive (`allowed`) and
 * stretches after the first forbidden entry (`restricted`), and gives the last point
 * before that entry. Distances are in kilometres along the route.
 */
import along from '@turf/along'
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import bbox from '@turf/bbox'
import { feature, lineString } from '@turf/helpers'
import length from '@turf/length'
import lineIntersect from '@turf/line-intersect'
import lineSliceAlong from '@turf/line-slice-along'
import nearestPointOnLine from '@turf/nearest-point-on-line'
import type { BBox, LineString, MultiPolygon, Position } from 'geojson'

/** A zone the route must not enter. */
export interface ForbiddenZone {
  id: string
  geometry: MultiPolygon
}

/** A piece of the route and whether the visitor may drive it. */
export interface RouteStretch {
  kind: 'allowed' | 'restricted'
  line: LineString
  fromKm: number
  toKm: number
}

/** Result of {@link checkRoute}. */
export interface RouteCheck {
  /** `clear`: no forbidden zone on the way; `cut`: the route enters one. */
  outcome: 'clear' | 'cut'
  totalKm: number
  /** Stretches in order along the route. */
  stretches: RouteStretch[]
  /** Zone the route starts in, and where it leaves it; `null` when it starts outside. */
  startsInside: { zoneId: string; exitKm: number } | null
  /** First forbidden entry after the start (or after leaving the starting zone). */
  entry: { zoneId: string; km: number; point: Position } | null
  /** Last point before that entry, `stopBeforeKm` short of it. */
  stop: { km: number; point: Position } | null
}

/**
 * Distance kept between the stop point and the zone boundary, so the point is clearly
 * outside even with the approximate perimeters some zones have.
 */
export const STOP_BEFORE_KM = 0.03

/** Crossings closer than this are the same one (a vertex shared by two edges). */
const SAME_POINT_KM = 0.001

function boxesOverlap(a: BBox, b: BBox): boolean {
  return a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
}

/**
 * Finds where the route crosses the boundaries of the given zones.
 *
 * @returns Sorted distances along the route, in kilometres.
 */
function crossings(route: LineString, zones: readonly ForbiddenZone[]): number[] {
  const line = feature(route)
  const distances: number[] = []
  for (const zone of zones) {
    for (const point of lineIntersect(line, feature(zone.geometry)).features) {
      distances.push(nearestPointOnLine(line, point).properties.lineDistance)
    }
  }
  return distances
    .sort((a, b) => a - b)
    .filter((distance, index, sorted) => index === 0 || distance - (sorted[index - 1] ?? 0) > SAME_POINT_KM)
}

/**
 * Finds the zone that contains a point of the route.
 *
 * @returns The zone's id, or `null` when the point is outside every zone.
 */
function zoneAt(route: LineString, km: number, zones: readonly ForbiddenZone[]): string | null {
  const point = along(feature(route), km)
  return zones.find((zone) => booleanPointInPolygon(point, zone.geometry))?.id ?? null
}

/** Cuts the part of the route between two distances. */
function slice(route: LineString, fromKm: number, toKm: number): LineString {
  return lineSliceAlong(feature(route), fromKm, toKm).geometry
}

/**
 * Checks a route.
 *
 * @param coordinates The route as `[longitude, latitude]` positions, at least two.
 * @param zones Zones the visitor cannot enter now (see `cutsRoute`).
 * @returns How the route relates to those zones.
 */
export function checkRoute(coordinates: Position[], zones: readonly ForbiddenZone[]): RouteCheck {
  const route = lineString(coordinates).geometry
  const totalKm = length(feature(route))
  const routeBox = bbox(route)
  // Only zones whose bounding box meets the route's can be crossed.
  const nearby = zones.filter((zone) => boxesOverlap(routeBox, bbox(zone.geometry)))

  // Stretches between consecutive crossings, each marked with the zone it lies in.
  const cuts = [0, ...crossings(route, nearby).filter((km) => km > 0 && km < totalKm), totalKm]
  const pieces = cuts.slice(1).map((toKm, index) => {
    const fromKm = cuts[index] ?? 0
    return { fromKm, toKm, zoneId: zoneAt(route, (fromKm + toKm) / 2, nearby) }
  })

  const first = pieces[0]
  const startZone = first?.zoneId ?? null
  // When the route starts inside a zone, the check continues from where it leaves it.
  const exitKm = startZone ? (pieces.find((piece) => piece.zoneId === null)?.fromKm ?? totalKm) : 0
  const entered = pieces.find((piece) => piece.zoneId !== null && piece.fromKm >= exitKm && piece.fromKm > 0)

  const stretches: RouteStretch[] = []
  const add = (kind: RouteStretch['kind'], fromKm: number, toKm: number): void => {
    if (toKm - fromKm > 0) stretches.push({ kind, line: slice(route, fromKm, toKm), fromKm, toKm })
  }
  if (startZone) add('restricted', 0, exitKm)
  const entryKm = entered?.fromKm ?? totalKm
  add('allowed', exitKm, entryKm)
  add('restricted', entryKm, totalKm)

  const stopKm = entered ? Math.max(exitKm, entered.fromKm - STOP_BEFORE_KM) : null
  return {
    outcome: startZone || entered ? 'cut' : 'clear',
    totalKm,
    stretches,
    startsInside: startZone ? { zoneId: startZone, exitKm } : null,
    entry: entered?.zoneId
      ? { zoneId: entered.zoneId, km: entered.fromKm, point: along(feature(route), entered.fromKm).geometry.coordinates }
      : null,
    stop: stopKm === null ? null : { km: stopKm, point: along(feature(route), stopKm).geometry.coordinates },
  }
}

/**
 * Lists the zones a route passes through, in no particular order. Used for the zones that
 * do not cut the route but that the visitor should review, such as those with conditions.
 *
 * @param coordinates The route as `[longitude, latitude]` positions, at least two.
 * @param zones Zones to look for.
 * @returns The ids of the zones the route crosses, starts in or runs inside.
 */
export function zonesCrossed(coordinates: Position[], zones: readonly ForbiddenZone[]): string[] {
  const route = lineString(coordinates)
  const routeBox = bbox(route)
  const start = coordinates[0] ?? [0, 0]
  return zones
    .filter((zone) => boxesOverlap(routeBox, bbox(zone.geometry)))
    .filter((zone) => booleanPointInPolygon(start, zone.geometry) || lineIntersect(route, feature(zone.geometry)).features.length > 0)
    .map((zone) => zone.id)
}
