/**
 * Draws a checked route: the stretches the visitor may drive in solid green, those that
 * run between zones (corridors) in green with a light centre line, those inside a
 * forbidden zone in dashed red, the origin, the destination and the last point before
 * the zone. Colours come from CSS classes (map-page.css).
 */
import L from 'leaflet'
import type { Position } from 'geojson'
import type { RouteCheck } from '../routing/route-check'
import type { LonLat } from '../routing/osrm-router'
import type { ParkingOption } from '../routing/parking'

/** Texts of the marker tooltips. */
export interface RouteLabels {
  origin: string
  destination: string
  stop: string
}

/** Controls returned by {@link createRouteLayer}. */
export interface RouteLayer {
  /** Shows the origin and destination markers that are set; `null` hides one. */
  setPoints(origin: LonLat | null, destination: LonLat | null, labels: RouteLabels): void
  /** Draws a checked route, or removes it with `null`. */
  setRoute(check: RouteCheck | null, labels: RouteLabels): void
  /** Moves the map to show the whole route and its points. */
  showAll(): void
  /** Centres the map on the stop point, if there is one. */
  showStop(): void
  /** Shows car parks with a tooltip text each, or removes them with an empty list. */
  setParkings(parkings: readonly ParkingOption[], label: (parking: ParkingOption) => string): void
  /** Centres the map on a car park and opens its tooltip. */
  showParking(id: string): void
}

/** Leaflet uses `[latitude, longitude]`; GeoJSON and OSRM use `[longitude, latitude]`. */
const toLatLng = ([lon, lat]: Position): L.LatLngTuple => [lat ?? 0, lon ?? 0]

/**
 * Adds the route layers to the map.
 *
 * @param map The Leaflet map.
 */
export function createRouteLayer(map: L.Map): RouteLayer {
  // Own pane between the zones (overlay pane, 400) and Leaflet's markers (600), so the
  // route stays above zones however late they load.
  const pane = map.createPane('route')
  pane.style.zIndex = '450'
  const lines = L.layerGroup().addTo(map)
  const markers = L.layerGroup().addTo(map)
  let origin: L.CircleMarker | null = null
  let destination: L.CircleMarker | null = null
  let stop: L.CircleMarker | null = null
  const parkings = L.layerGroup().addTo(map)
  const parkingMarkers = new Map<string, L.Marker>()
  const parkingIcon = L.divIcon({ className: 'parking-marker', html: '<span aria-hidden="true">P</span>', iconSize: [24, 24] })

  const marker = (point: Position, className: string, label: string, radius: number): L.CircleMarker =>
    L.circleMarker(toLatLng(point), { pane: 'route', radius, weight: 3, className, interactive: true })
      .bindTooltip(label, { direction: 'top', offset: [0, -radius] })
      .addTo(markers)

  const line = (latLngs: L.LatLngTuple[], className: string, weight: number): void => {
    L.polyline(latLngs, { pane: 'route', className, weight, interactive: false }).addTo(lines)
  }

  return {
    setPoints(from, to, labels) {
      origin?.remove()
      destination?.remove()
      origin = from ? marker(from, 'route-point route-point--origin', labels.origin, 7) : null
      destination = to ? marker(to, 'route-point route-point--destination', labels.destination, 7) : null
    },
    setRoute(check, labels) {
      lines.clearLayers()
      stop?.remove()
      stop = null
      if (!check) return
      for (const stretch of check.stretches) {
        // A wide dark casing under each line keeps it readable over the map and the zones.
        const latLngs = stretch.line.coordinates.map(toLatLng)
        line(latLngs, 'route-casing', 9)
        line(latLngs, `route-line route-line--${stretch.kind}`, 5)
        if (stretch.kind === 'corridor') line(latLngs, 'route-line route-line--corridor-mark', 1.5)
      }
      if (check.stop) {
        stop = marker(check.stop.point, 'route-point route-point--stop', labels.stop, 9)
        stop.bringToFront()
      }
    },
    showAll() {
      const bounds = L.latLngBounds([])
      lines.eachLayer((layer) => bounds.extend((layer as L.Polyline).getBounds()))
      markers.eachLayer((layer) => bounds.extend((layer as L.CircleMarker).getLatLng()))
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 })
    },
    showStop() {
      if (stop) map.setView(stop.getLatLng(), Math.max(map.getZoom(), 16))
    },
    setParkings(options, label) {
      parkings.clearLayers()
      parkingMarkers.clear()
      for (const option of options) {
        const marker = L.marker(toLatLng(option.lonLat), { icon: parkingIcon, title: label(option), keyboard: false })
          .bindTooltip(label(option), { direction: 'top', offset: [0, -12] })
          .addTo(parkings)
        parkingMarkers.set(option.id, marker)
      }
    },
    showParking(id) {
      const marker = parkingMarkers.get(id)
      if (!marker) return
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 17))
      marker.openTooltip()
    },
  }
}
