/**
 * Draws the zones on the map, coloured by their verdict for the chosen label.
 *
 * Each zone is drawn twice: its perimeter, and a point at its centre that is only
 * shown when the map is zoomed out, where most perimeters are too small to see or click.
 * Colours come from CSS classes (`zone--<verdict>`, see map-page.css), so they use the
 * design tokens. Before a label is chosen every zone is drawn as `zone--neutral`.
 */
import L from 'leaflet'
import type { Verdict } from '../zones/restriction'
import type { Zone } from '../zones/zone'

/** Below this zoom the centre points are shown; from it on, only the perimeters. */
const POINTS_MAX_ZOOM = 10

/** Controls returned by {@link createZoneLayer}. */
export interface ZoneLayer {
  /** Colours every zone by its verdict, or neutrally when there is no label (`null`). */
  setVerdicts(verdicts: ReadonlyMap<string, Verdict> | null): void
  /** Highlights a zone, or none with `null`. */
  select(id: string | null): void
  /** Moves the map to show a whole zone. */
  showZone(id: string): void
}

/** The two shapes that represent one zone. */
interface ZoneShapes {
  perimeter: L.GeoJSON
  point: L.CircleMarker
}

/**
 * Builds the CSS class of a zone's shapes.
 *
 * @param verdict The zone's verdict, or `neutral` when there is no label.
 * @param selected Whether the zone is the selected one.
 */
function zoneClass(verdict: Verdict | 'neutral', selected: boolean): string {
  return `zone zone--${verdict}${selected ? ' zone--selected' : ''}`
}

/** Class of a centre point: the zone class plus `zone--point`, drawn more opaque. */
function pointClass(verdict: Verdict | 'neutral', selected: boolean): string {
  return `${zoneClass(verdict, selected)} zone--point`
}

/**
 * Applies a class to a Leaflet vector layer. Leaflet only reads `className` when it
 * creates the SVG element, so later changes go straight to the element.
 */
function setClass(layer: L.Path, className: string): void {
  layer.options.className = className
  const element = (layer as L.Path & { getElement(): Element | undefined }).getElement()
  element?.setAttribute('class', `leaflet-interactive ${className}`)
}

/**
 * Adds the zones to the map.
 *
 * @param map The Leaflet map.
 * @param zones Every zone to draw.
 * @param onSelect Called with a zone when the visitor clicks it.
 * @returns Controls to colour, select and show zones.
 */
export function createZoneLayer(map: L.Map, zones: readonly Zone[], onSelect: (zone: Zone) => void): ZoneLayer {
  const perimeters = L.layerGroup().addTo(map)
  const points = L.layerGroup()
  const shapes = new Map<string, ZoneShapes>()
  let verdicts: ReadonlyMap<string, Verdict> | null = null
  let selected: string | null = null

  for (const zone of zones) {
    const perimeter = L.geoJSON(zone.geometry, { style: { className: zoneClass('neutral', false), weight: 2 } })
    const point = L.circleMarker(perimeter.getBounds().getCenter(), { radius: 7, weight: 2, className: pointClass('neutral', false) })
    for (const layer of [perimeter, point]) {
      layer.bindTooltip(zone.name, { sticky: true })
      layer.on('click', () => onSelect(zone))
    }
    perimeter.addTo(perimeters)
    point.addTo(points)
    shapes.set(zone.id, { perimeter, point })
  }

  const restyle = (): void => {
    for (const [id, { perimeter, point }] of shapes) {
      const verdict = verdicts?.get(id) ?? 'neutral'
      perimeter.eachLayer((layer) => setClass(layer as L.Path, zoneClass(verdict, id === selected)))
      setClass(point, pointClass(verdict, id === selected))
    }
  }

  const togglePoints = (): void => {
    if (map.getZoom() < POINTS_MAX_ZOOM) points.addTo(map)
    else points.remove()
  }
  map.on('zoomend', togglePoints)
  togglePoints()

  return {
    setVerdicts(next) {
      verdicts = next
      restyle()
    },
    select(id) {
      selected = id
      restyle()
      if (id) shapes.get(id)?.perimeter.bringToFront()
    },
    showZone(id) {
      const zone = shapes.get(id)
      if (zone) map.fitBounds(zone.perimeter.getBounds(), { padding: [32, 32], maxZoom: 15 })
    },
  }
}
