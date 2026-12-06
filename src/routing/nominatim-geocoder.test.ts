/** Tests for the address search, with a fake fetch and a fake clock. */
import { describe, expect, it } from 'vitest'
import { createGeocoder, parsePlaces, searchUrl } from './nominatim-geocoder'

const ANSWER = [
  { lat: '40.4169', lon: '-3.7035', display_name: 'Puerta del Sol, Sol, Centro, Madrid, Comunidad de Madrid, España' },
  { lat: 'x', lon: '-3', display_name: 'Sin coordenadas' },
]

describe('Nominatim geocoder', () => {
  it('searches only in Spain, in the page language', () => {
    const url = searchUrl('Puerta del Sol', 'en')
    expect(url.searchParams.get('q')).toBe('Puerta del Sol')
    expect(url.searchParams.get('countrycodes')).toBe('es')
    expect(url.searchParams.get('accept-language')).toBe('en')
  })

  it('reads places with a short name and leaves out invalid ones', () => {
    expect(parsePlaces(ANSWER)).toEqual([
      {
        name: 'Puerta del Sol, Sol, Centro',
        address: 'Puerta del Sol, Sol, Centro, Madrid, Comunidad de Madrid, España',
        lonLat: [-3.7035, 40.4169],
      },
    ])
  })

  it('waits so two searches are at least a second apart', async () => {
    let clock = 10_000
    const waits: number[] = []
    const geocoder = createGeocoder(
      (async () => new Response(JSON.stringify(ANSWER))) as unknown as typeof fetch,
      () => clock,
      async (ms) => {
        waits.push(ms)
        clock += ms
      },
      () => true,
    )
    await geocoder.search('Sol', 'es')
    clock += 300
    await geocoder.search('Gran Vía', 'es')
    clock += 5000
    await geocoder.search('Atocha', 'es')
    expect(waits).toEqual([700])
  })
})
