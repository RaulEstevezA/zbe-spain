import { describe, expect, it } from 'vitest'
import type { Route } from '../routing/osrm-router'
import type { RouteCheck } from '../routing/route-check'
import { formatDistance, formatDuration, statusChip, type RouteState } from './route-summary'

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
    expect(statusChip(checked({}, [{ id: 'z', name: 'Z', verdict: 'conditional' }]), 'es')?.tone).toBe('warning')
    expect(statusChip(checked({ outcome: 'cut', startsInside: { zoneId: 'z', exitKm: 1 } }), 'en')?.text).toBe('Origin in a forbidden zone')
    const cut = statusChip(
      checked({ outcome: 'cut', entry: { zoneId: 'z', km: 7.03, point: [0, 0] }, stop: { km: 7, point: [0, 0] } }),
      'es',
    )
    expect(cut).toEqual({ text: 'Tramo prohibido · para a los 7 km', tone: 'danger', leadsToResult: true })
  })

  it('points to the explanation when the route fails', () => {
    expect(statusChip({ kind: 'failed', failure: 'timeout' }, 'en')).toEqual({
      text: 'Could not calculate',
      tone: 'danger',
      leadsToResult: true,
    })
  })
})
