/** Tests for the verdict of a zone for a visitor's car with a given label, now. */
import { describe, expect, it } from 'vitest'
import type { LocalMoment } from './clock'
import { assessZone, cutsRoute, scheduleCovers } from './restriction'
import type { Zone, ZoneRule } from './zone'

/** Wednesday 9 December 2026, 10:00. */
const WEDNESDAY: LocalMoment = { date: '2026-12-09', time: '10:00', weekday: 3 }
/** Sunday 13 December 2026, 10:00. */
const SUNDAY: LocalMoment = { date: '2026-12-13', time: '10:00', weekday: 7 }

/** Forbids cars without a label at all times, with fines, since 2025. */
function rule(overrides: Partial<ZoneRule> = {}): ZoneRule {
  return {
    access: 'prohibido',
    scope: 'zona',
    labels: ['A'],
    profile: 'todos',
    vehicles: 'todos',
    condition: 'siempre',
    fined: true,
    from: '2025-01-01',
    until: null,
    schedule: null,
    note: null,
    ...overrides,
  }
}

function zone(rules: ZoneRule[], overrides: Partial<Zone> = {}): Zone {
  return {
    id: 'test',
    name: 'Zona de prueba',
    municipality: 'Villaluna',
    sanctionState: 'sanciona',
    confidence: 'alta',
    rules,
    summary: null,
    nextChange: null,
    officialUrl: null,
    verifiedOn: null,
    geometryPrecision: 'oficial',
    geometry: { type: 'MultiPolygon', coordinates: [] },
    ...overrides,
  }
}

const verdict = (z: Zone, label: 'A' | 'B' | 'C' | 'ECO' | '0' = 'A', moment = WEDNESDAY) => assessZone(z, label, moment).verdict

describe('assessZone', () => {
  it('blocks the labels a fined rule forbids and allows the rest', () => {
    const z = zone([rule({ labels: ['B', 'A'] })])
    expect(verdict(z, 'A')).toBe('blocked')
    expect(verdict(z, 'B')).toBe('blocked')
    expect(verdict(z, 'C')).toBe('allowed')
  })

  it('gives a warning while the rule is not fined yet', () => {
    expect(verdict(zone([rule({ fined: false })]))).toBe('warning')
  })

  it('prefers the fined rule when a warning rule also applies', () => {
    expect(verdict(zone([rule({ fined: false }), rule()]))).toBe('blocked')
  })

  it('ignores rules that have not started or have ended', () => {
    expect(verdict(zone([rule({ from: '2027-01-01' })]))).toBe('allowed')
    expect(verdict(zone([rule({ until: '2026-01-01' })]))).toBe('allowed')
    expect(verdict(zone([rule({ from: null })]))).toBe('blocked')
  })

  it('treats a rule for every label as forbidding every label', () => {
    const z = zone([rule({ access: 'solo_autorizados', labels: null })])
    expect(verdict(z, '0')).toBe('blocked')
    expect(verdict(z, 'ECO')).toBe('blocked')
  })

  it('ignores rules for residents and for vehicles that are not cars', () => {
    expect(verdict(zone([rule({ profile: 'domiciliados' })]))).toBe('allowed')
    expect(verdict(zone([rule({ profile: 'no_domiciliados' })]))).toBe('blocked')
    expect(verdict(zone([rule({ vehicles: { types: ['camion', 'autobus'] } })]))).toBe('allowed')
    expect(verdict(zone([rule({ vehicles: { minMassKg: 12000 } })]))).toBe('allowed')
    expect(verdict(zone([rule({ vehicles: { types: ['turismo', 'moto'] } })]))).toBe('blocked')
  })

  it('marks as conditional what depends on time, episodes, fuel, access type or streets', () => {
    const weekdays = { days: 'L-V' as const, ranges: [{ from: '07:00', to: '20:00' }], holidays: false }
    expect(verdict(zone([rule({ schedule: weekdays })]))).toBe('blocked')
    expect(verdict(zone([rule({ schedule: weekdays })]), 'A', SUNDAY)).toBe('conditional')
    expect(verdict(zone([rule({ condition: 'episodio_contaminacion' })]))).toBe('conditional')
    expect(verdict(zone([rule({ vehicles: { fuel: 'diesel' } })]))).toBe('conditional')
    expect(verdict(zone([rule({ access: 'condicionado' })]))).toBe('conditional')
    expect(verdict(zone([rule({ access: 'solo_aparcamiento' })]))).toBe('conditional')
    expect(verdict(zone([rule({ scope: 'calles_senalizadas' })]))).toBe('conditional')
  })

  it('lists forbidding rules before conditional ones', () => {
    const episodes = rule({ condition: 'episodio_contaminacion', labels: ['B', 'A'] })
    const result = assessZone(zone([episodes, rule()]), 'A', WEDNESDAY)
    expect(result.effects.map((effect) => effect.condition)).toEqual([null, 'episodes'])
  })

  it('does not restrict in suspended zones and reports zones without rules', () => {
    expect(verdict(zone([rule()], { sanctionState: 'suspendida' }))).toBe('allowed')
    expect(verdict(zone([rule()], { sanctionState: 'sin_restricciones' }))).toBe('allowed')
    expect(verdict(zone([]))).toBe('unknown')
  })
})

describe('scheduleCovers', () => {
  const schedule = (days: 'L-V' | 'L-S' | 'L-D', from: string, to: string) => ({ days, ranges: [{ from, to }], holidays: false })

  it('checks the day and the time range', () => {
    expect(scheduleCovers(schedule('L-V', '07:00', '20:00'), WEDNESDAY)).toBe(true)
    expect(scheduleCovers(schedule('L-V', '07:00', '20:00'), { ...WEDNESDAY, time: '20:00' })).toBe(false)
    expect(scheduleCovers(schedule('L-S', '07:00', '20:00'), SUNDAY)).toBe(false)
    expect(scheduleCovers(schedule('L-D', '00:00', '24:00'), { ...SUNDAY, time: '23:59' })).toBe(true)
  })

  it('handles ranges that cross midnight', () => {
    const night = schedule('L-D', '21:00', '09:00')
    expect(scheduleCovers(night, { ...WEDNESDAY, time: '23:00' })).toBe(true)
    expect(scheduleCovers(night, { ...WEDNESDAY, time: '08:59' })).toBe(true)
    expect(scheduleCovers(night, WEDNESDAY)).toBe(false)
  })
})

describe('cutsRoute', () => {
  it('cuts only where entry is forbidden now', () => {
    expect(cutsRoute('blocked')).toBe(true)
    expect(cutsRoute('warning')).toBe(true)
    expect(cutsRoute('conditional')).toBe(false)
    expect(cutsRoute('allowed')).toBe(false)
    expect(cutsRoute('unknown')).toBe(false)
  })
})
