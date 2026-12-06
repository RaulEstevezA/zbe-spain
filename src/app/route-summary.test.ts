import { describe, expect, it } from 'vitest'
import { formatDistance, formatDuration } from './route-summary'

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
