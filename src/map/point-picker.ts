/**
 * Picking a point by clicking the map, for the origin or the destination.
 *
 * While picking, the map shows a crosshair cursor and the next click gives the point;
 * Escape cancels. Clicks on zones still reach the map, so the zone layer asks
 * {@link PointPicker.active} to ignore them while a point is being picked.
 */
import type L from 'leaflet'
import type { LonLat } from '../routing/osrm-router'

/** Controls returned by {@link createPointPicker}. */
export interface PointPicker {
  /** Waits for a click on the map; `onPick` receives the point, or `null` if cancelled. */
  start(onPick: (point: LonLat | null) => void): void
  /** Stops waiting, as if cancelled. */
  cancel(): void
  /** Whether the map is waiting for a click. */
  active(): boolean
}

/**
 * Creates the picker for a map.
 *
 * @param map The Leaflet map.
 */
export function createPointPicker(map: L.Map): PointPicker {
  let pending: ((point: LonLat | null) => void) | null = null
  const container = map.getContainer()

  const finish = (point: LonLat | null): void => {
    const callback = pending
    pending = null
    container.classList.remove('map--picking')
    map.off('click', onClick)
    document.removeEventListener('keydown', onKey)
    callback?.(point)
  }
  const onClick = (event: L.LeafletMouseEvent): void => finish([event.latlng.lng, event.latlng.lat])
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') finish(null)
  }

  return {
    start(onPick) {
      if (pending) finish(null)
      pending = onPick
      container.classList.add('map--picking')
      map.on('click', onClick)
      document.addEventListener('keydown', onKey)
    },
    cancel() {
      if (pending) finish(null)
    },
    active() {
      return pending !== null
    },
  }
}
