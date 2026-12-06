/** Tests for the label passed from the menu to the map in the address. */
import { describe, expect, it } from 'vitest'
import { labelFromSearch, mapLinkFor } from './label-link'

describe('label link', () => {
  it('adds the label to the map address', () => {
    expect(mapLinkFor('./map.html', 'ECO')).toBe('./map.html?label=ECO')
    expect(mapLinkFor('./map.html', '0')).toBe('./map.html?label=0')
  })

  it('reads the label back from the query string', () => {
    expect(labelFromSearch('?label=ECO')).toBe('ECO')
    expect(labelFromSearch('?other=1&label=B')).toBe('B')
  })

  it('ignores a missing or unknown label', () => {
    expect(labelFromSearch('')).toBeNull()
    expect(labelFromSearch('?label=Z')).toBeNull()
    expect(labelFromSearch('?label=eco')).toBeNull()
  })
})
