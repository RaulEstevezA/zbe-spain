/** Tests for downloading the zones, with a fake fetch instead of the network. */
import { describe, expect, it } from 'vitest'
import { loadAtlasZones, ZoneLoadError } from './atlas-zbe-source'

const ZONES = {
  zonas: [
    {
      id: 'test-zone',
      nombre: 'Zona de prueba',
      reglas: [],
      geometria: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0],
            ],
          ],
        ],
      },
    },
  ],
  attribution: ['Atlas ZBE'],
}

/** Builds a fetch that answers each file name with the given response. */
function fakeFetch(answers: Record<string, () => Response>): typeof fetch {
  return (async (input: URL | RequestInfo) => {
    const name = String(input).split('/').pop() ?? ''
    const answer = answers[name]
    if (!answer) throw new TypeError('Failed to fetch')
    return answer()
  }) as typeof fetch
}

const json =
  (body: unknown, status = 200) =>
  () =>
    new Response(JSON.stringify(body), { status })

async function loadError(fetchFn: typeof fetch, online = true): Promise<ZoneLoadError> {
  const error = await loadAtlasZones(fetchFn, online).catch((caught: unknown) => caught)
  expect(error).toBeInstanceOf(ZoneLoadError)
  return error as ZoneLoadError
}

describe('loadAtlasZones', () => {
  it('loads the zones and the generation date', async () => {
    const data = await loadAtlasZones(
      fakeFetch({ 'zonas.json': json(ZONES), 'meta.json': json({ generatedAt: '2026-12-05T05:16:21Z' }) }),
      true,
    )
    expect(data.zones).toHaveLength(1)
    expect(data.generatedAt).toBe('2026-12-05T05:16:21Z')
  })

  it('still loads the zones when meta.json fails', async () => {
    const data = await loadAtlasZones(fakeFetch({ 'zonas.json': json(ZONES) }), true)
    expect(data.zones).toHaveLength(1)
    expect(data.generatedAt).toBeNull()
  })

  it('reports each kind of failure', async () => {
    expect((await loadError(fakeFetch({}), false)).kind).toBe('offline')
    expect((await loadError(fakeFetch({}))).kind).toBe('network')
    const http = await loadError(fakeFetch({ 'zonas.json': json({}, 503) }))
    expect([http.kind, http.status]).toEqual(['http', 503])
    expect((await loadError(fakeFetch({ 'zonas.json': json({ other: true }) }))).kind).toBe('format')
    expect((await loadError(fakeFetch({ 'zonas.json': () => new Response('<html>') }))).kind).toBe('format')
  })
})
