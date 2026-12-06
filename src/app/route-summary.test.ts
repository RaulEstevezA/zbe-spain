import { describe, expect, it } from 'vitest'
import type { Route } from '../routing/osrm-router'
import type { RouteCheck } from '../routing/route-check'
import { formatDistance, formatDuration, reviewTexts, statusChip, type RouteState } from './route-summary'

describe('formatDistance', () => {
  it('writes metres below one kilometre, rounded to tens', () => {
    expect(formatDistance(0.234, 'es')).toBe('230 m')
    expect(formatDistance(0.004, 'en')).toBe('0 m')
  })

  it('writes kilometres with one decimal in the page language', () => {
    expect(formatDistance(12.34, 'es')).toBe('12,3 km')
    expect(formatDistance(12.34, 'en')).toBe('12.3 km')
  })

  it('drops the decimal on long distances', () => {
    expect(formatDistance(612.7, 'en')).toBe('613 km')
  })
})

describe('formatDuration', () => {
  it('writes minutes, never less than one', () => {
    expect(formatDuration(0.2)).toBe('1 min')
    expect(formatDuration(18.4)).toBe('18 min')
  })

  it('writes hours and zero-padded minutes', () => {
    expect(formatDuration(65)).toBe('1 h 05 min')
  })
})

describe('statusChip', () => {
  const route: Route = { coordinates: [], distanceKm: 10, durationMinutes: 12 }
  const clear: RouteCheck = { outcome: 'clear', totalKm: 10, stretches: [], startsInside: null, entry: null, stop: null, corridors: [] }
  const checked = (check: Partial<RouteCheck>, review: Extract<RouteState, { kind: 'checked' }>['review'] = []): RouteState => ({
    kind: 'checked',
    route,
    check: { ...clear, ...check },
    zoneName: (id) => id,
    review,
    parking: { kind: 'idle' },
  })

  it('says nothing until there is a route to calculate', () => {
    expect(statusChip({ kind: 'empty' }, 'es')).toBeNull()
    expect(statusChip({ kind: 'incomplete' }, 'es')).toBeNull()
  })

  it('does not lead anywhere while calculating', () => {
    expect(statusChip({ kind: 'routing' }, 'es')).toEqual({ text: 'Calculando la ruta…', tone: 'neutral', leadsToResult: false })
  })

  it('sums up each result', () => {
    expect(statusChip(checked({}), 'es')?.text).toBe('Sin zonas prohibidas')
    expect(statusChip(checked({}, [{ id: 'z', name: 'Z', verdict: 'conditional', place: 'route' }]), 'es')?.tone).toBe('warning')
    expect(statusChip(checked({ outcome: 'cut', startsInside: { zoneId: 'z', exitKm: 1 } }), 'en')?.text).toBe('Origin in a forbidden zone')
    const cut = statusChip(
      checked({ outcome: 'cut', entry: { zoneId: 'z', km: 7.03, point: [0, 0] }, stop: { km: 7, point: [0, 0] } }),
      'es',
    )
    expect(cut).toEqual({ text: 'Tramo con prohibición', tone: 'danger', leadsToResult: true })
  })

  it('points to the explanation when the route fails', () => {
    expect(statusChip({ kind: 'failed', failure: 'timeout' }, 'en')).toEqual({
      text: 'Could not calculate',
      tone: 'danger',
      leadsToResult: true,
    })
  })
})

describe('reviewTexts', () => {
  it('says when the origin or the destination is inside a zone to review', () => {
    const texts = reviewTexts(
      [
        { id: 'c', name: 'Madrid Centro', verdict: 'conditional', place: 'origin' },
        { id: 'u', name: 'Benidorm', verdict: 'unknown', place: 'destination' },
      ],
      'es',
    )
    expect(texts).toEqual([
      'El origen está dentro de Madrid Centro, donde tu etiqueta solo puede circular con condiciones: revisa su ficha abajo.',
      'El destino está dentro de Benidorm, que no publica sus reglas: revisa su ficha abajo.',
    ])
  })

  it('groups the zones along the way in one sentence', () => {
    const texts = reviewTexts(
      [
        { id: 'a', name: 'A', verdict: 'conditional', place: 'route' },
        { id: 'b', name: 'B', verdict: 'unknown', place: 'route' },
      ],
      'en',
    )
    expect(texts).toEqual(['The route also passes through A and B, with conditions or without published rules: review them below.'])
  })

  it('says nothing when there is nothing to review', () => {
    expect(reviewTexts([], 'es')).toEqual([])
  })
})
