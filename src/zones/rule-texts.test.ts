/** Tests for the readable descriptions of rules and schedules. */
import { describe, expect, it } from 'vitest'
import { formatDate, ruleText, scheduleText } from './rule-texts'
import type { ZoneRule } from './zone'

const RULE: ZoneRule = {
  access: 'prohibido',
  scope: 'zona',
  labels: ['A'],
  profile: 'todos',
  vehicles: 'todos',
  condition: 'siempre',
  fined: true,
  from: '2025-01-01',
  until: null,
  schedule: { days: 'L-V', ranges: [{ from: '07:00', to: '20:00' }], holidays: false },
  note: null,
}

describe('scheduleText', () => {
  it('describes a rule without schedule or with the whole week as all times', () => {
    expect(scheduleText(null, 'es')).toBe('a todas horas')
    expect(scheduleText({ days: 'L-D', ranges: [{ from: '00:00', to: '24:00' }], holidays: true }, 'en')).toBe('at all times')
  })

  it('lists the days and the time ranges', () => {
    expect(scheduleText(RULE.schedule, 'es')).toBe('de lunes a viernes, 07:00–20:00')
    expect(scheduleText({ days: 'L-S', ranges: [{ from: '00:00', to: '24:00' }], holidays: false }, 'en')).toBe('Monday to Saturday')
  })
})

describe('ruleText', () => {
  it('describes access, schedule and fines', () => {
    expect(ruleText(RULE, 'es')).toBe('Prohibido entrar · de lunes a viernes, 07:00–20:00 · con multa')
    expect(ruleText({ ...RULE, fined: false, schedule: null }, 'en')).toBe('No entry · at all times · warnings only')
  })

  it('adds the end date when the rule has one', () => {
    expect(ruleText({ ...RULE, until: '2027-09-15' }, 'es')).toContain('hasta el 15 de septiembre de 2027')
  })
})

describe('formatDate', () => {
  it('formats the published date without shifting the day', () => {
    expect(formatDate('2026-01-01', 'es')).toBe('1 de enero de 2026')
    expect(formatDate('2026-01-01', 'en')).toBe('1 January 2026')
  })
})
