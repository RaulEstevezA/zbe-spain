/** Tests for reading the Atlas ZBE zones file. */
import { describe, expect, it } from 'vitest'
import { parseAtlasZones, ZoneFormatError } from './atlas-zbe-parser'

/** Small square perimeter: the tests only check how it is read, not where it is. */
const SQUARE = {
  type: 'MultiPolygon',
  coordinates: [
    [
      [
        [-3.71, 40.41],
        [-3.69, 40.41],
        [-3.69, 40.43],
        [-3.71, 40.43],
        [-3.71, 40.41],
      ],
    ],
  ],
}

/** A rule with every field, in the shape Atlas ZBE publishes. */
const RULE = {
  acceso: 'prohibido',
  alcance: 'zona',
  etiquetas: ['B', 'A'],
  perfil: 'no_domiciliados',
  vehiculos: 'todos',
  condicion: 'siempre',
  sanciona: true,
  desde: '2025-01-01',
  hasta: null,
  horario: { dias: 'L-V', tramos: [{ desde: '07:00', hasta: '20:00' }], festivos: false },
  nota: null,
}

function zone(overrides: Record<string, unknown> = {}) {
  return {
    id: 'test-zone',
    nombre: 'Zona de prueba',
    municipio: 'Villaluna',
    estadoSancion: 'sanciona',
    confianza: 'alta',
    reglas: [RULE],
    editorial: { resumen: 'Resumen de prueba.' },
    fechas: { proximoCambio: { fecha: '2030-01-01', descripcion: 'Cambio previsto.' } },
    urlOficial: 'https://example.com/zbe',
    verificadoEl: '2026-10-26',
    geometriaPrecision: 'oficial',
    geometria: SQUARE,
    ...overrides,
  }
}

describe('parseAtlasZones', () => {
  it('reads a complete zone', () => {
    const data = parseAtlasZones({ zonas: [zone()], attribution: ['Atlas ZBE'] }, '2026-12-05T05:16:21Z')
    expect(data.skipped).toBe(0)
    expect(data.attribution).toEqual(['Atlas ZBE'])
    expect(data.generatedAt).toBe('2026-12-05T05:16:21Z')
    const [result] = data.zones
    expect(result).toMatchObject({
      id: 'test-zone',
      name: 'Zona de prueba',
      municipality: 'Villaluna',
      sanctionState: 'sanciona',
      summary: 'Resumen de prueba.',
      nextChange: { date: '2030-01-01', description: 'Cambio previsto.' },
      officialUrl: 'https://example.com/zbe',
      geometryPrecision: 'oficial',
    })
    expect(result?.rules).toEqual([
      {
        access: 'prohibido',
        scope: 'zona',
        labels: ['B', 'A'],
        profile: 'no_domiciliados',
        vehicles: 'todos',
        condition: 'siempre',
        fined: true,
        from: '2025-01-01',
        until: null,
        schedule: { days: 'L-V', ranges: [{ from: '07:00', to: '20:00' }], holidays: false },
        note: null,
      },
    ])
  })

  it('reads rules for every label and for some vehicle types', () => {
    const rule = { ...RULE, etiquetas: null, vehiculos: { tipos: ['turismo', 'moto'], nota: 'Solo turismos y motos' }, horario: null }
    const [result] = parseAtlasZones({ zonas: [zone({ reglas: [rule] })] }).zones
    expect(result?.rules[0]).toMatchObject({
      labels: null,
      vehicles: { types: ['turismo', 'moto'], note: 'Solo turismos y motos' },
      schedule: null,
    })
  })

  it('leaves out zones without identifier, name or valid perimeter', () => {
    const data = parseAtlasZones({
      zonas: [zone(), zone({ id: '' }), zone({ nombre: null }), zone({ geometria: { type: 'Polygon', coordinates: [] } }), 'zone'],
    })
    expect(data.zones).toHaveLength(1)
    expect(data.skipped).toBe(4)
  })

  it('leaves out rules with unknown values instead of guessing', () => {
    const unknown = [
      { ...RULE, acceso: 'otro' },
      { ...RULE, etiquetas: ['Z'] },
      { ...RULE, sanciona: 'sí' },
      { ...RULE, horario: { dias: 'L-X' } },
    ]
    const [result] = parseAtlasZones({ zonas: [zone({ reglas: [RULE, ...unknown] })] }).zones
    expect(result?.rules).toHaveLength(1)
  })

  it('uses safe defaults for unknown states and links', () => {
    const [result] = parseAtlasZones({
      zonas: [zone({ estadoSancion: 'nuevo_estado', urlOficial: 'javascript:alert(1)', geometriaPrecision: 'otra' })],
    }).zones
    expect(result?.sanctionState).toBe('sin_verificar')
    expect(result?.officialUrl).toBeNull()
    expect(result?.geometryPrecision).toBe('aproximada')
  })

  it('rejects a file without a list of zones', () => {
    expect(() => parseAtlasZones({ zones: [] })).toThrow(ZoneFormatError)
    expect(() => parseAtlasZones(null)).toThrow(ZoneFormatError)
  })
})
