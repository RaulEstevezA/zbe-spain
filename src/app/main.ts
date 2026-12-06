/**
 * Entry point of the map page (map.html).
 *
 * Composes the page: the site language, the label chosen in the menu, the base map, the
 * zones loaded from Atlas ZBE, coloured by their verdict for that label, and the route
 * planner, which cuts the route before the first zone the label cannot enter now. Each
 * part lives in its own module; this file only connects them and keeps the shared state
 * (language, label, loaded zones and the current route).
 */
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import 'leaflet/dist/leaflet.css'
import '../styles/site.css'
import '../styles/labels.css'
import '../styles/map-page.css'
import '../motion'
import type { Language } from '../i18n/language'
import { startLanguageSwitcher } from '../i18n/language-switcher'
import { createPageTranslator } from '../i18n/page-translator'
import { LABEL_PARAM, labelFromSearch } from '../labels/label-link'
import { createLabelPicker } from '../labels/label-picker'
import type { LabelCode } from '../labels/labels'
import { createBaseMap } from '../map/base-map'
import { createPointPicker } from '../map/point-picker'
import { createRouteLayer, type RouteLabels } from '../map/route-layer'
import { createZoneLayer, type ZoneLayer } from '../map/zone-layer'
import { createGeocoder } from '../routing/nominatim-geocoder'
import { findRoute, type Route } from '../routing/osrm-router'
import {
  chooseParkings,
  PARKING_RADIUS_KM,
  parkingSearchCentres,
  searchParkings,
  type Parking,
  type ParkingOption,
} from '../routing/parking'
import { checkRoute, zonesCrossed, type ForbiddenZone, type RouteCheck } from '../routing/route-check'
import { ServiceError } from '../routing/service-error'
import { loadAtlasZones, ZoneLoadError } from '../zones/atlas-zbe-source'
import { spanishMoment } from '../zones/clock'
import { assessZone, cutsRoute, type Verdict } from '../zones/restriction'
import type { Zone } from '../zones/zone'
import { createDataStatus } from './data-status'
import { createLegend } from './legend'
import { createRouteForm, type ChosenPlace, type RouteEnd } from './route-form'
import { createRouteSummary, parkingName, type ParkingState, type ZoneToReview } from './route-summary'
import { createZoneFinder } from './zone-finder'
import { createZonePanel } from './zone-panel'

/** Page description, translated for search engines and link previews. */
const DESCRIPTION: Record<Language, string> = {
  es: 'Mapa de las Zonas de Bajas Emisiones de España según tu etiqueta ambiental.',
  en: "Map of Spain's Low Emission Zones for your environmental label.",
}

/** Verdicts depend on the time of day, so they are recalculated this often. */
const REASSESS_INTERVAL_MS = 60_000

/** Tooltips of the route markers. */
const ROUTE_LABELS: Record<Language, RouteLabels> = {
  es: { origin: 'Origen', destination: 'Destino', stop: 'Último punto antes de la zona' },
  en: { origin: 'Origin', destination: 'Destination', stop: 'Last point before the zone' },
}

/** Zoom used to show a single origin or destination. */
const POINT_ZOOM = 14

/**
 * Text under the label picker.
 *
 * @param label The chosen label, or `null` when the map was opened without one.
 * @param language The page language.
 */
function labelHint(label: LabelCode | null, language: Language): string {
  if (label) return ''
  return language === 'en' ? 'Choose your label to see which zones restrict it.' : 'Elige tu etiqueta para ver qué zonas la restringen.'
}

/**
 * Keeps the label in the address, so reloading or sharing the page keeps the choice.
 * The label is not stored anywhere else.
 *
 * @param label The label chosen in the panel.
 */
function rememberInAddress(label: LabelCode): void {
  const url = new URL(location.href)
  url.searchParams.set(LABEL_PARAM, label)
  history.replaceState(null, '', url)
}

/**
 * Gives every zone its verdict for a label at the current moment.
 *
 * @param zones The loaded zones.
 * @param label The chosen label.
 * @returns The verdict of each zone, by zone id.
 */
function assessAll(zones: readonly Zone[], label: LabelCode): Map<string, Verdict> {
  const now = spanishMoment(new Date())
  return new Map(zones.map((zone) => [zone.id, assessZone(zone, label, now).verdict]))
}

const hint = document.getElementById('label-hint') as HTMLElement
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
let label = labelFromSearch(location.search)
let language: Language = 'es'
let zones: Zone[] = []
let zoneLayer: ZoneLayer | null = null
let selectedZone: Zone | null = null
const ends: Record<RouteEnd, ChosenPlace | null> = { origin: null, destination: null }
let route: Route | null = null
let routeCheck: RouteCheck | null = null
/** Zones to review of the shown check, to know whether a new check changes anything. */
let routeReviewKey = ''
/** Zones that cut the shown route, and zones on it to review. */
let routeForbidden: ForbiddenZone[] = []
let routeReview: ZoneToReview[] = []
let parking: ParkingState = { kind: 'idle' }
/** Identifies the latest car park search, so an outdated one is discarded. */
let parkingRequest = 0
/** Identifies the latest route request, so a slower earlier answer is discarded. */
let routeRequest = 0

/** Shows the selected zone in the panel, assessed for the current label. */
function refreshZonePanel(): void {
  zonePanel.show(
    selectedZone && {
      zone: selectedZone,
      label,
      assessment: label ? assessZone(selectedZone, label, spanishMoment(new Date())) : null,
    },
  )
}

/** Colours the zones for the current label, or neutrally when there is none. */
function refreshVerdicts(): void {
  if (label) document.body.dataset.label = label
  zoneLayer?.setVerdicts(label ? assessAll(zones, label) : null)
  refreshZonePanel()
  refreshRouteCheck()
}

/**
 * Checks the current route against the zones that restrict the label now and draws the
 * result. Called when the route arrives and whenever the verdicts may have changed.
 */
function refreshRouteCheck(): void {
  if (!route) return
  if (!label || zones.length === 0) {
    routeCheck = null
    routeLayer.setRoute(null, ROUTE_LABELS[language])
    routeSummary.show({ kind: label ? 'no_zones' : 'no_label' })
    return
  }
  const now = spanishMoment(new Date())
  const assessed = zones.map((zone) => ({ zone, verdict: assessZone(zone, label as LabelCode, now).verdict }))
  const shapes = (keep: (verdict: Verdict) => boolean) =>
    assessed.filter(({ verdict }) => keep(verdict)).map(({ zone }) => ({ id: zone.id, geometry: zone.geometry, group: zone.municipality }))
  const check = checkRoute(route.coordinates, shapes(cutsRoute))
  // Zones that do not cut the route but whose access depends on conditions or is unknown.
  const toReview = new Set(
    zonesCrossed(
      route.coordinates,
      shapes((verdict) => verdict === 'conditional' || verdict === 'unknown'),
    ),
  )
  const origin = route.coordinates[0] ?? [0, 0]
  const destination = route.coordinates.at(-1) ?? origin
  const review = assessed
    .filter(({ zone }) => toReview.has(zone.id))
    .map(({ zone, verdict }): ZoneToReview => {
      const place = booleanPointInPolygon(origin, zone.geometry)
        ? 'origin'
        : booleanPointInPolygon(destination, zone.geometry)
          ? 'destination'
          : 'route'
      return { id: zone.id, name: zone.name, verdict, place }
    })
  // The minute-by-minute reassessment usually changes nothing: the panel is left alone
  // then, so a focused button is not replaced under the visitor.
  const reviewKey = review.map((zone) => `${zone.id}:${zone.verdict}`).join()
  if (routeCheck && sameCheck(routeCheck, check) && reviewKey === routeReviewKey) return
  routeReviewKey = reviewKey
  routeCheck = check
  routeForbidden = shapes(cutsRoute)
  routeReview = review
  routeLayer.setRoute(check, ROUTE_LABELS[language])
  // A new result moves or removes the stop point: earlier car parks no longer apply.
  setParking({ kind: 'idle' })
}

/** Shows the checked route in the summary with the current car park search. */
function showCheckedRoute(): void {
  if (route && routeCheck) routeSummary.show({ kind: 'checked', route, check: routeCheck, zoneName, review: routeReview, parking })
}

/**
 * Changes the car park search shown in the summary and on the map.
 *
 * @param next The new state; any state but `found` removes the car parks from the map.
 */
function setParking(next: ParkingState): void {
  if (next.kind !== 'searching') parkingRequest++
  parking = next
  routeLayer.setParkings(next.kind === 'found' ? next.options : [], parkingLabel)
  showCheckedRoute()
}

/**
 * Scrolls the page to the map when it is not fully in view, as on narrow screens, where
 * the panel is above the map: a button that moves the map then also shows it.
 */
function revealMap(): void {
  const shell = document.querySelector('.map-shell') as HTMLElement
  const { top, bottom } = shell.getBoundingClientRect()
  if (top >= 0 && bottom <= window.innerHeight) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  shell.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' })
}

/** Tooltip of a car park on the map. */
function parkingLabel(option: ParkingOption): string {
  return parkingName(option, language)
}

/**
 * Searches public car parks outside the zones near the stop point, moving back along the
 * route when there are none (see parking.ts). Nominatim gets one request per second.
 */
async function findParking(): Promise<void> {
  const check = routeCheck
  if (!route || !check?.stop) return
  const id = ++parkingRequest
  const stop = check.stop.point as [number, number]
  const found: Parking[] = []
  try {
    for (const [step, centre] of parkingSearchCentres(route.coordinates, check).entries()) {
      parking = { kind: 'searching', step }
      showCheckedRoute()
      found.push(...(await searchParkings(geocoder, centre, PARKING_RADIUS_KM, language)))
      if (id !== parkingRequest) return
      const options = chooseParkings(found, stop, routeForbidden)
      if (options.length > 0) return setParking({ kind: 'found', options, movedBack: step > 0 })
    }
    setParking({ kind: 'none' })
  } catch (error) {
    if (id !== parkingRequest) return
    setParking({ kind: 'failed', failure: error instanceof ServiceError ? error.kind : 'unexpected' })
    if (!(error instanceof ServiceError)) console.error(error)
  }
}

/** Whether two checks of the same route give the same result. */
function sameCheck(a: RouteCheck, b: RouteCheck): boolean {
  const key = (check: RouteCheck): string =>
    JSON.stringify([
      check.stretches.map(({ kind, fromKm, toKm }) => [kind, fromKm, toKm]),
      check.entry?.zoneId,
      check.startsInside?.zoneId,
      check.corridors,
    ])
  return key(a) === key(b)
}

/** Name of a loaded zone, for the route summary. */
function zoneName(id: string): string {
  return zones.find((zone) => zone.id === id)?.name ?? id
}

/** Draws the origin and destination markers that are set. */
function drawEnds(): void {
  routeLayer.setPoints(ends.origin?.lonLat ?? null, ends.destination?.lonLat ?? null, ROUTE_LABELS[language])
  clearRoute.hidden = !ends.origin && !ends.destination
}

/** Asks for the route between the chosen origin and destination, then checks it. */
async function planRoute(): Promise<void> {
  const id = ++routeRequest
  route = null
  routeCheck = null
  parkingRequest++
  parking = { kind: 'idle' }
  routeLayer.setParkings([], parkingLabel)
  routeLayer.setRoute(null, ROUTE_LABELS[language])
  if (!ends.origin || !ends.destination) {
    routeSummary.show({ kind: ends.origin || ends.destination ? 'incomplete' : 'empty' })
    return
  }
  routeSummary.show({ kind: 'routing' })
  try {
    const found = await findRoute(ends.origin.lonLat, ends.destination.lonLat)
    if (id !== routeRequest) return
    route = found
    refreshRouteCheck()
    routeLayer.showAll()
  } catch (error) {
    if (id !== routeRequest) return
    routeSummary.show({ kind: 'failed', failure: error instanceof ServiceError ? error.kind : 'unexpected' })
    if (!(error instanceof ServiceError)) console.error(error)
  }
}

/**
 * Receives a new origin or destination from the form.
 *
 * @param end Which end changed.
 * @param place The chosen place, or `null` when the field was emptied.
 */
function setEnd(end: RouteEnd, place: ChosenPlace | null): void {
  ends[end] = place
  drawEnds()
  const other = ends[end === 'origin' ? 'destination' : 'origin']
  // With a single point there is no route to frame: the map shows that point.
  if (place && !other) {
    const [lon, lat] = place.lonLat
    baseMap.map.setView([lat, lon], Math.max(baseMap.map.getZoom(), POINT_ZOOM))
  }
  void planRoute()
}

/**
 * Selects a zone everywhere it appears: on the map, in the list and in the panel.
 *
 * @param zone The zone to select, or `null` to clear the selection.
 * @param showOnMap Whether to move the map to the zone, as when it is chosen in the list.
 */
function selectZone(zone: Zone | null, showOnMap = false): void {
  selectedZone = zone
  zoneLayer?.select(zone?.id ?? null)
  zoneFinder.select(zone?.id ?? null)
  if (zone && showOnMap) zoneLayer?.showZone(zone.id)
  refreshZonePanel()
}

const picker = createLabelPicker(document.getElementById('label-options') as HTMLElement, label, (next) => {
  label = next
  rememberInAddress(next)
  hint.textContent = labelHint(label, language)
  refreshVerdicts()
})

// The map starts with the attribution in Spanish, the language of the HTML; the language
// switcher applies the real language at once through its listeners.
const baseMap = createBaseMap(document.getElementById('map') as HTMLElement, language)

const pointPicker = createPointPicker(baseMap.map)
const routeLayer = createRouteLayer(baseMap.map)
// One Nominatim client for addresses and car parks, so both share its one-per-second limit.
const geocoder = createGeocoder()
const routeForm = createRouteForm(document.getElementById('route-planner') as HTMLElement, geocoder, pointPicker, setEnd)
const routeSummary = createRouteSummary(
  document.getElementById('route-summary') as HTMLElement,
  document.getElementById('route-status') as HTMLButtonElement,
  {
    showStop: () => {
      routeLayer.showStop()
      revealMap()
    },
    showZone: (id) => selectZone(zones.find((zone) => zone.id === id) ?? null, true),
    findParking: () => void findParking(),
    showParking: (id) => {
      routeLayer.showParking(id)
      revealMap()
    },
    showResult: () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      document.querySelector('.route-result-section')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    },
  },
)
const clearRoute = document.getElementById('route-clear') as HTMLButtonElement
clearRoute.addEventListener('click', () => {
  routeForm.clear()
  ends.origin = null
  ends.destination = null
  drawEnds()
  void planRoute()
  ;(document.getElementById('route-origin') as HTMLInputElement).focus()
})

const dataStatus = createDataStatus(
  document.getElementById('data-status') as HTMLElement,
  document.getElementById('data-retry') as HTMLButtonElement,
  () => void loadZones(),
)
const showLegend = createLegend(document.getElementById('legend') as HTMLElement)
const zonePanel = createZonePanel(document.getElementById('zone-panel') as HTMLElement, () => selectZone(null))
const zoneFinder = createZoneFinder(document.getElementById('zone-finder') as HTMLSelectElement, (zone) => selectZone(zone, true))

startLanguageSwitcher(document.querySelector('.language-switch') as HTMLElement, [
  createPageTranslator(document),
  (next) => {
    language = next
    if (description) description.content = DESCRIPTION[next]
    picker.setLanguage(next)
    hint.textContent = labelHint(label, next)
    baseMap.setLanguage(next)
    dataStatus.setLanguage(next)
    showLegend(next)
    zonePanel.setLanguage(next)
    zoneFinder.setLanguage(next)
    routeForm.setLanguage(next)
    routeSummary.setLanguage(next)
    drawEnds()
    if (routeCheck) routeLayer.setRoute(routeCheck, ROUTE_LABELS[next])
    if (parking.kind === 'found') routeLayer.setParkings(parking.options, parkingLabel)
  },
])

/**
 * Lists the credits Atlas ZBE publishes with its data, as the ODbL licence requires.
 *
 * @param lines One credit per source, in Spanish, as published.
 */
function showCredits(lines: readonly string[]): void {
  const list = document.getElementById('credits-list') as HTMLElement
  list.replaceChildren(
    ...lines.map((line) => {
      const item = document.createElement('li')
      item.textContent = line
      return item
    }),
  )
}

/** Downloads the zones and draws them. Called at start and by the retry button. */
async function loadZones(): Promise<void> {
  dataStatus.show({ kind: 'loading' })
  try {
    const data = await loadAtlasZones()
    zones = data.zones
    // While a route point is being picked, a click on a zone sets the point instead.
    zoneLayer = createZoneLayer(baseMap.map, zones, (zone) => {
      if (!pointPicker.active()) selectZone(zone)
    })
    zoneFinder.setZones(zones)
    showCredits(data.attribution)
    refreshVerdicts()
    dataStatus.show({ kind: 'loaded', data })
  } catch (error) {
    dataStatus.show({ kind: 'failed', reason: error instanceof ZoneLoadError ? error.kind : 'unexpected' })
    if (!(error instanceof ZoneLoadError)) console.error(error)
  }
}

void loadZones()
setInterval(refreshVerdicts, REASSESS_INTERVAL_MS)
