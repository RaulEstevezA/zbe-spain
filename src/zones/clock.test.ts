/** Tests for Spanish local time, independent of the time zone of the machine running them. */
import { describe, expect, it } from 'vitest'
import { spanishMoment } from './clock'

describe('spanishMoment', () => {
  it('uses Spanish time in winter (UTC+1)', () => {
    expect(spanishMoment(new Date('2026-12-07T06:30:00Z'))).toEqual({ date: '2026-12-07', time: '07:30', weekday: 1 })
  })

  it('uses Spanish time in summer (UTC+2) and crosses midnight', () => {
    expect(spanishMoment(new Date('2026-07-04T22:15:00Z'))).toEqual({ date: '2026-07-05', time: '00:15', weekday: 7 })
  })
})
