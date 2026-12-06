/**
 * Result of a route check in the side panel.
 *
 * It says whether the route enters a zone that restricts the label now and, if so, how
 * far the visitor can drive before the boundary and how far the destination is from
 * there. Zones the route passes through that do not cut it but depend on conditions, or
 * publish no rules, are listed to be reviewed. On request, it lists public car parks
 * outside the zones near the stop point (see parking.ts). A short status chip, shown next
 * to the route fields on narrow screens where the result is below the map, sums it up
 * and leads to it. It always reminds that the point before a zone is not necessarily a place where
 * one may stop or park. The texts are rebuilt on every language change.
 */
import { LOCALES, type Language } from '../i18n/language'
import type { RouteCheck } from '../routing/route-check'
import type { Route } from '../routing/osrm-router'
import type { ParkingKind, ParkingOption } from '../routing/parking'
import type { Verdict } from '../zones/restriction'
import { VERDICT_TEXTS } from '../zones/verdict-texts'
import { failureText, type ServiceFailure } from './service-texts'

/** A zone on the route that does not cut it but that the visitor should review. */
export interface ZoneToReview {
  id: string
  name: string
  verdict: Verdict
  /** Whether the zone holds the origin, the destination, or only a stretch of the route. */
  place: 'origin' | 'destination' | 'route'
}

/**
 * Explains the zones to review: those that hold the origin or the destination one by
 * one, and the rest of the route together.
 *
 * @param review The zones to review.
 * @param language The page language.
 * @returns One paragraph per point inside a zone, and one for the zones along the way.
 */
export function reviewTexts(review: readonly ZoneToReview[], language: Language): string[] {
  const en = language === 'en'
  const why = (zone: ZoneToReview): string =>
    zone.verdict === 'unknown'
      ? en
        ? 'which publishes no rules'
        : 'que no publica sus reglas'
      : en
        ? 'where your label may only drive under conditions'
        : 'donde tu etiqueta solo puede circular con condiciones'
  const texts = review
    .filter((zone) => zone.place !== 'route')
    .map((zone) =>
      zone.place === 'origin'
        ? en
          ? `The origin is inside ${zone.name}, ${why(zone)}: review its details below.`
          : `El origen está dentro de ${zone.name}, ${why(zone)}: revisa su ficha abajo.`
        : en
          ? `The destination is inside ${zone.name}, ${why(zone)}: review its details below.`
          : `El destino está dentro de ${zone.name}, ${why(zone)}: revisa su ficha abajo.`,
    )
  const along = review.filter((zone) => zone.place === 'route').map((zone) => zone.name)
  if (along.length > 0) {
    const list = new Intl.ListFormat(LOCALES[language], { type: 'conjunction' }).format(along)
    texts.push(
      en
        ? `The route also passes through ${list}, with conditions or without published rules: review ${along.length === 1 ? 'it' : 'them'} below.`
        : `La ruta también pasa por ${list}, con condiciones o sin reglas publicadas: ${along.length === 1 ? 'revísala' : 'revísalas'} abajo.`,
    )
  }
  return texts
}

/** The car park search for the stop point. */
export type ParkingState =
  | { kind: 'idle' }
  | { kind: 'searching'; step: number }
  | { kind: 'found'; options: readonly ParkingOption[]; movedBack: boolean }
  | { kind: 'none' }
  | { kind: 'failed'; failure: ServiceFailure }

/** What the visitor can do from the summary. */
export interface RouteSummaryActions {
  /** Shows the point before the zone on the map. */
  showStop(): void
  /** Opens the details of a zone to review. */
  showZone(id: string): void
  /** Searches car parks near the stop point. */
  findParking(): void
  /** Shows a car park on the map. */
  showParking(id: string): void
  /** Takes the visitor to the result, from the status chip. */
  showResult(): void
}

/** Colour of the status chip. */
export type ChipTone = 'neutral' | 'success' | 'warning' | 'danger'

/** The status chip: a few words and a tone, and whether there is a result to go to. */
export interface StatusChip {
  text: string
  tone: ChipTone
  leadsToResult: boolean
}

/**
 * Sums up a route state in a few words for the status chip.
 *
 * @param state What the summary shows.
 * @param language The page language.
 * @returns The chip, or `null` when there is nothing to say.
 */
export function statusChip(state: RouteState, language: Language): StatusChip | null {
  const en = language === 'en'
  const chip = (text: string, tone: ChipTone, leadsToResult = true): StatusChip => ({ text, tone, leadsToResult })
  switch (state.kind) {
    case 'empty':
    case 'incomplete':
      return null
    case 'routing':
      return chip(en ? 'Calculating route…' : 'Calculando la ruta…', 'neutral', false)
    case 'no_label':
      return chip(en ? 'Choose your label' : 'Elige tu etiqueta', 'warning', false)
    case 'no_zones':
      return chip(en ? 'Waiting for the zones' : 'Esperando las zonas', 'neutral', false)
    case 'failed':
      return chip(en ? 'Could not calculate' : 'No se pudo calcular', 'danger')
    case 'checked': {
      const { check } = state
      // Short enough to fit next to the clear button; the distances are in the result.
      if (check.stop) return chip(en ? 'Forbidden stretch' : 'Tramo con prohibición', 'danger')
      if (check.startsInside) return chip(en ? 'Origin in a forbidden zone' : 'Origen en zona prohibida', 'danger')
      if (state.review.length > 0) return chip(en ? 'Check zones' : 'Consultar zonas', 'warning')
      return chip(en ? 'No forbidden zones' : 'Sin zonas prohibidas', 'success')
    }
  }
}

const PARKING_KINDS: Record<ParkingKind, Record<Language, string>> = {
  park_ride: { es: 'Aparcamiento disuasorio', en: 'Park and ride' },
  underground: { es: 'Aparcamiento subterráneo', en: 'Underground car park' },
  multi_storey: { es: 'Aparcamiento de varias plantas', en: 'Multi-storey car park' },
  surface: { es: 'Aparcamiento en superficie', en: 'Surface car park' },
  street: { es: 'Aparcamiento en la calle', en: 'On-street parking' },
  other: { es: 'Aparcamiento', en: 'Car park' },
}

/**
 * Name of a car park: its own, or its kind when it has none.
 *
 * @param option The car park.
 * @param language The page language.
 */
export function parkingName(option: ParkingOption, language: Language): string {
  return option.name ?? PARKING_KINDS[option.kind][language]
}

/** Details line of a car park: kind, price, size and distance to the stop point. */
function parkingDetails(option: ParkingOption, language: Language): string {
  const en = language === 'en'
  const parts = [
    option.name ? PARKING_KINDS[option.kind][language] : null,
    option.fee === null ? null : option.fee ? (en ? 'paid' : 'de pago') : en ? 'free' : 'gratuito',
    option.capacity ? (en ? `${option.capacity} spaces` : `${option.capacity} plazas`) : null,
    en ? `${formatDistance(option.distanceKm, language)} from the point` : `a ${formatDistance(option.distanceKm, language)} del punto`,
  ]
  return parts.filter((part) => part !== null).join(' · ')
}

/** What the summary shows. */
export type RouteState =
  | { kind: 'empty' }
  | { kind: 'incomplete' }
  | { kind: 'no_label' }
  | { kind: 'no_zones' }
  | { kind: 'routing' }
  | { kind: 'failed'; failure: ServiceFailure }
  | {
      kind: 'checked'
      route: Route
      check: RouteCheck
      zoneName: (id: string) => string
      review: readonly ZoneToReview[]
      parking: ParkingState
    }

/** Controls returned by {@link createRouteSummary}. */
export interface RouteSummary {
  show(state: RouteState): void
  setLanguage(language: Language): void
}

/** Below this the route is considered to end inside the zone it starts in. */
const SAME_KM = 0.01

/**
 * Writes a distance: metres below one kilometre, kilometres with one decimal above.
 *
 * @param km Distance in kilometres.
 * @param language The page language.
 */
export function formatDistance(km: number, language: Language): string {
  const locale = LOCALES[language]
  if (km < 1) return `${new Intl.NumberFormat(locale).format(Math.max(0, Math.round((km * 1000) / 10) * 10))} m`
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: km < 100 ? 1 : 0 }).format(km)} km`
}

/**
 * Writes a driving time, rounded to the minute.
 *
 * @param minutes Duration in minutes.
 */
export function formatDuration(minutes: number): string {
  const total = Math.max(1, Math.round(minutes))
  const hours = Math.floor(total / 60)
  return hours === 0 ? `${total} min` : `${hours} h ${String(total % 60).padStart(2, '0')} min`
}

/** One fact of the result: a term and its value. */
type Fact = [term: string, value: string]

/** Texts of a checked route, ready to be shown. */
/** A result box: red when the route is cut, amber for conditions, green when clear. */
interface ResultBox {
  outcome: 'clear' | 'cut' | 'review'
  title: string
  paragraphs: string[]
}

/** Texts of a checked route, ready to be shown. */
interface CheckedTexts {
  boxes: ResultBox[]
  facts: Fact[]
  /** The disclaimer about the stop point, when there is one. */
  caution: string | null
}

/** Kinds of mark the route legend can explain. */
type LegendKey = 'allowed' | 'corridor' | 'restricted' | 'stop'

const LEGEND: Record<LegendKey, Record<Language, string>> = {
  allowed: { es: 'Se puede circular', en: 'You may drive' },
  corridor: { es: 'Vía excluida de la zona', en: 'Road excluded from the zone' },
  restricted: { es: 'Dentro de zona prohibida', en: 'Inside a forbidden zone' },
  stop: { es: 'Último punto antes de la zona', en: 'Last point before the zone' },
}

/**
 * Explains the corridors of a route, if it has any.
 *
 * @returns A paragraph, or `null` when the route has no corridor.
 */
function corridorText(check: RouteCheck, zoneName: (id: string) => string, language: Language): string | null {
  if (check.corridors.length === 0) return null
  const km = check.corridors.reduce((sum, corridor) => sum + corridor.toKm - corridor.fromKm, 0)
  const names = [...new Set(check.corridors.map((corridor) => zoneName(corridor.zoneId)))]
  const list = new Intl.ListFormat(LOCALES[language], { type: 'conjunction' }).format(names)
  const distance = formatDistance(km, language)
  return language === 'en'
    ? `${distance} of the route run along roads excluded from ${list}, such as motorways: they cross the zone but you may drive them. They are shown in green with a light line.`
    : `${distance} de la ruta van por vías excluidas de ${list}, como autovías: atraviesan la zona, pero se puede circular por ellas. Se muestran en verde con una línea clara.`
}

/**
 * Builds the texts of a checked route, in the order of the journey: a box for the origin
 * when it is inside a zone, then a box for the rest of the route.
 */
function checkedTexts(state: Extract<RouteState, { kind: 'checked' }>, language: Language): CheckedTexts {
  const { route, check, zoneName, review } = state
  const en = language === 'en'
  const distance = (km: number): string => formatDistance(km, language)
  const total: Fact = [en ? 'Whole route' : 'Ruta completa', `${distance(check.totalKm)} · ${formatDuration(route.durationMinutes)}`]
  const boxes: ResultBox[] = []

  // The origin: inside a forbidden zone, or inside a zone to review.
  const reviewAtOrigin = review.filter((zone) => zone.place === 'origin')
  if (check.startsInside) {
    const zone = zoneName(check.startsInside.zoneId)
    const exitKm = check.startsInside.exitKm
    const whole = exitKm >= check.totalKm - SAME_KM
    boxes.push({
      outcome: 'cut',
      title: whole
        ? en
          ? 'The whole route is inside a forbidden zone'
          : 'Toda la ruta está dentro de una zona prohibida'
        : en
          ? 'You set off from a forbidden zone'
          : 'Sales de una zona prohibida',
      paragraphs: [
        whole
          ? en
            ? `The whole route is inside ${zone}, which restricts your label now.`
            : `Toda la ruta está dentro de ${zone}, que ahora restringe tu etiqueta.`
          : en
            ? `The origin is inside ${zone}, which restricts your label now. The route leaves the zones of that city after ${distance(exitKm)}; the stretches inside them are marked in red.`
            : `El origen está dentro de ${zone}, que ahora restringe tu etiqueta. La ruta sale de las zonas de esa ciudad a los ${distance(exitKm)}; los tramos dentro de ellas se marcan en rojo.`,
        ...reviewTexts(reviewAtOrigin, language),
      ],
    })
  } else if (reviewAtOrigin.length > 0) {
    boxes.push({
      outcome: 'review',
      title: en ? 'The origin has conditions' : 'El origen tiene condiciones',
      paragraphs: reviewTexts(reviewAtOrigin, language),
    })
  }

  // The rest of the route: the corridors and the zones to review on the way and at the end.
  const corridors = corridorText(check, zoneName, language)
  const onTheWay = [
    ...(corridors ? [corridors] : []),
    ...reviewTexts(
      review.filter((zone) => zone.place !== 'origin'),
      language,
    ),
  ]

  if (check.entry && check.stop) {
    const zone = zoneName(check.entry.zoneId)
    boxes.push({
      outcome: 'cut',
      title: en ? `Stop before ${zone}` : `Para antes de ${zone}`,
      paragraphs: [
        en
          ? `The route enters ${zone}, which restricts your label now. The stretches inside forbidden zones are marked in red, and the point shows where to stop before the boundary.`
          : `La ruta entra en ${zone}, que ahora restringe tu etiqueta. Los tramos dentro de zonas prohibidas se marcan en rojo, y el punto indica dónde parar antes del límite.`,
        ...onTheWay,
      ],
    })
    return {
      boxes,
      facts: [
        [en ? 'Up to the point before the zone' : 'Hasta el punto antes de la zona', distance(check.stop.km)],
        [en ? 'From there to the destination' : 'Desde ahí hasta el destino', distance(check.totalKm - check.stop.km)],
        total,
      ],
      caution: en
        ? 'This point only marks where the zone begins: it is not necessarily a place where you may stop or park. Look for a car park nearby and check the official rules of the city council.'
        : 'Este punto solo marca dónde empieza la zona: no es necesariamente un lugar donde se pueda parar o aparcar. Busca un aparcamiento cercano y consulta la normativa oficial del ayuntamiento.',
    }
  }

  if (check.startsInside) {
    // No other zone after the origin: what is on the way goes in the origin box.
    boxes[0]?.paragraphs.push(...onTheWay)
    return { boxes, facts: [total], caution: null }
  }

  boxes.push({
    outcome: 'clear',
    title: en ? 'No forbidden zone on the way' : 'Sin zonas prohibidas en el camino',
    paragraphs: [
      en
        ? 'The route does not enter any zone that forbids your label now, according to the Atlas ZBE data.'
        : 'La ruta no entra en ninguna zona que ahora prohíba tu etiqueta, según los datos de Atlas ZBE.',
      ...onTheWay,
    ],
  })
  return { boxes, facts: [total], caution: null }
}

/** Texts of the states without a result: a single line. */
function lineText(state: Exclude<RouteState, { kind: 'checked' | 'empty' }>, language: Language): string {
  const en = language === 'en'
  switch (state.kind) {
    case 'incomplete':
      return en ? 'Set the origin and the destination to see the route.' : 'Indica el origen y el destino para ver la ruta.'
    case 'no_label':
      return en ? 'Choose your label to check the route.' : 'Elige tu etiqueta para comprobar la ruta.'
    case 'no_zones':
      return en ? 'The route can be checked once the zones have loaded.' : 'La ruta se podrá comprobar cuando se hayan cargado las zonas.'
    case 'routing':
      return en ? 'Calculating the route…' : 'Calculando la ruta…'
    case 'failed':
      return failureText('route', state.failure, language)
  }
}

/**
 * Connects the summary.
 *
 * @param root Element that receives the summary.
 * @param chip Button that shows the status chip.
 * @param actions What the buttons of the summary do.
 */
export function createRouteSummary(root: HTMLElement, chip: HTMLButtonElement, actions: RouteSummaryActions): RouteSummary {
  const chipText = chip.querySelector('.route-status__text') as HTMLElement
  chip.addEventListener('click', () => {
    if (chip.getAttribute('aria-disabled') !== 'true') actions.showResult()
  })
  let state: RouteState = { kind: 'empty' }
  let language: Language = 'es'

  const element = (tag: string, className: string, text = ''): HTMLElement => {
    const node = document.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }

  const parkingBlock = (parking: ParkingState): HTMLElement => {
    const en = language === 'en'
    const block = element('div', 'route-parking')
    const title = element('p', 'route-parking__title', en ? 'Where to leave the car' : 'Dónde dejar el coche')
    title.tabIndex = -1
    block.append(title)
    const line = (text: string, problem = false): void => {
      const node = element('p', 'route-parking__line', text)
      if (problem) node.dataset.tone = 'problem'
      block.append(node)
    }
    const findButton = (text: string): void => {
      const button = element('button', 'button route-parking__find', text)
      button.setAttribute('type', 'button')
      button.addEventListener('click', () => actions.findParking())
      block.append(button)
    }

    switch (parking.kind) {
      case 'idle':
        line(
          en
            ? 'Public car parks outside the zones near the point, from OpenStreetMap.'
            : 'Aparcamientos públicos fuera de las zonas cerca del punto, según OpenStreetMap.',
        )
        findButton(en ? 'Find car parks nearby' : 'Buscar aparcamientos cerca')
        break
      case 'searching':
        line(
          parking.step === 0
            ? en
              ? 'Searching car parks near the point…'
              : 'Buscando aparcamientos cerca del punto…'
            : en
              ? 'Nothing outside the zones there; searching further back along the route…'
              : 'Ahí no hay ninguno fuera de las zonas; buscando más atrás en la ruta…',
        )
        break
      case 'none':
        line(
          en
            ? 'No public car park outside the zones was found near the point or along the route before it.'
            : 'No se ha encontrado ningún aparcamiento público fuera de las zonas cerca del punto ni antes en la ruta.',
          true,
        )
        break
      case 'failed':
        line(failureText('parking', parking.failure, language), true)
        findButton(en ? 'Try again' : 'Reintentar')
        break
      case 'found': {
        if (parking.movedBack) {
          line(
            en
              ? 'Around the point everything is inside the zone, so these are further back along the route.'
              : 'Alrededor del punto todo está dentro de la zona, así que estos están antes, en la ruta.',
          )
        }
        const list = element('ul', 'route-parking__list')
        for (const option of parking.options) {
          const button = element('button', 'route-parking__option')
          button.setAttribute('type', 'button')
          const badge = element('span', 'route-parking__badge', 'P')
          badge.setAttribute('aria-hidden', 'true')
          button.append(
            badge,
            element('strong', '', parkingName(option, language)),
            element('span', 'route-parking__details', parkingDetails(option, language)),
          )
          button.addEventListener('click', () => actions.showParking(option.id))
          const item = document.createElement('li')
          item.append(button)
          list.append(item)
        }
        block.append(list)
        line(
          en
            ? 'OpenStreetMap data, not checked: confirm access, price and opening hours before you go.'
            : 'Datos de OpenStreetMap sin comprobar: confirma el acceso, el precio y el horario antes de ir.',
        )
        break
      }
    }
    return block
  }

  const renderChip = (): void => {
    const status = statusChip(state, language)
    chip.hidden = status === null
    if (!status) return
    chipText.textContent = status.text
    chip.dataset.tone = status.tone
    chip.setAttribute('aria-disabled', String(!status.leadsToResult))
    chip.title = status.leadsToResult ? (language === 'en' ? 'See the result' : 'Ver el resultado') : ''
  }

  const render = (): void => {
    renderChip()
    // A search started from the car park block keeps the focus in it when it is rebuilt.
    const parkingFocused = root.querySelector('.route-parking')?.contains(document.activeElement) ?? false
    renderState()
    if (parkingFocused) root.querySelector<HTMLElement>('.route-parking__title')?.focus()
  }

  const renderState = (): void => {
    root.dataset.state = state.kind
    if (state.kind === 'empty') return root.replaceChildren()
    if (state.kind !== 'checked') return root.replaceChildren(element('p', 'route-summary__line', lineText(state, language)))

    const texts = checkedTexts(state, language)
    const boxes = texts.boxes.map((box) => {
      const result = element('div', 'route-result')
      result.dataset.outcome = box.outcome
      result.append(
        element('p', 'route-result__title', box.title),
        ...box.paragraphs.map((text) => element('p', 'route-result__text', text)),
      )
      return result
    })

    const facts = element('dl', 'route-facts')
    for (const [term, value] of texts.facts) {
      const row = element('div', 'route-facts__row')
      row.append(element('dt', 'route-facts__term', term), element('dd', 'route-facts__value', value))
      facts.append(row)
    }

    const parts: HTMLElement[] = [...boxes, routeLegend(state.check), facts]
    if (state.check.stop) {
      const show = element(
        'button',
        'button route-summary__show',
        language === 'en' ? 'Show the point on the map' : 'Ver el punto en el mapa',
      )
      show.setAttribute('type', 'button')
      show.addEventListener('click', () => actions.showStop())
      parts.push(show)
    }
    if (texts.caution) parts.push(element('p', 'route-summary__caution', texts.caution))
    if (state.check.stop) parts.push(parkingBlock(state.parking))
    if (state.review.length > 0) parts.push(reviewList(state.review))
    root.replaceChildren(...parts)
  }

  const routeLegend = (check: RouteCheck): HTMLElement => {
    const kinds = new Set(check.stretches.map((stretch) => stretch.kind))
    const keys = (['allowed', 'corridor', 'restricted'] as const).filter((key) => kinds.has(key))
    const list = element('ul', 'route-legend')
    list.setAttribute('aria-label', language === 'en' ? 'Route key' : 'Leyenda de la ruta')
    for (const key of check.stop ? [...keys, 'stop' as const] : keys) {
      const item = element('li', 'route-legend__item')
      const swatch = element('span', `route-legend__swatch route-legend__swatch--${key}`)
      swatch.setAttribute('aria-hidden', 'true')
      item.append(swatch, element('span', '', LEGEND[key][language]))
      list.append(item)
    }
    return list
  }

  const reviewList = (zones: readonly ZoneToReview[]): HTMLElement => {
    const block = element('div', 'route-review')
    const list = element('ul', 'route-review__list')
    for (const zone of zones) {
      const button = element('button', 'route-review__zone')
      button.setAttribute('type', 'button')
      button.append(element('span', `route-review__swatch zone-swatch--${zone.verdict}`), element('strong', '', zone.name))
      button.append(element('span', 'route-review__verdict', VERDICT_TEXTS[zone.verdict][language].name))
      button.addEventListener('click', () => actions.showZone(zone.id))
      const item = document.createElement('li')
      item.append(button)
      list.append(item)
    }
    block.append(
      element('p', 'route-review__title', language === 'en' ? 'Zones on the route to review' : 'Zonas de la ruta que conviene revisar'),
      list,
    )
    return block
  }

  return {
    show(next) {
      state = next
      render()
    },
    setLanguage(next) {
      language = next
      render()
    },
  }
}
