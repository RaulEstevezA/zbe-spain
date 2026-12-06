/**
 * Reads the Atlas ZBE `zonas.json` file into the application's zone model.
 *
 * The file comes from an external service, so nothing is assumed: every value is
 * checked. A zone without an identifier, a name or a valid perimeter is left out and
 * counted in `skipped`, because it cannot be drawn or checked against a route. A rule
 * with a value the demo does not know is left out of its zone for the same reason: the
 * demo never guesses what an unknown rule means. Atlas ZBE promises that `v1` only gains
 * fields, so unknown fields are ignored.
 */
import type { MultiPolygon, Position } from 'geojson'
import { isLabelCode, type LabelCode } from '../labels/labels'
import type { Schedule, SanctionState, Vehicles, VehicleType, Zone, ZoneDataset, ZoneRule } from './zone'

/** A plain JSON object, before its fields are checked. */
type JsonObject = Record<string, unknown>

const SANCTION_STATES: readonly SanctionState[] = [
  'sanciona',
  'aviso',
  'aprobada_sin_aplicar',
  'solo_episodios',
  'suspendida',
  'sin_restricciones',
  'sin_verificar',
]
const ACCESS = ['prohibido', 'solo_autorizados', 'condicionado', 'solo_aparcamiento'] as const
const PROFILES = ['todos', 'no_domiciliados', 'domiciliados', 'residentes_zona'] as const
const VEHICLE_TYPES: readonly VehicleType[] = ['turismo', 'moto', 'ciclomotor', 'furgoneta', 'camion', 'autobus']
const DAYS = ['L-V', 'L-S', 'L-D'] as const
const TIME = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Error raised when the file is not an Atlas ZBE zones file at all. */
export class ZoneFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ZoneFormatError'
  }
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function date(value: unknown): string | null {
  return typeof value === 'string' && DATE.test(value) ? value : null
}

/**
 * Returns the value when it is one of the allowed strings.
 *
 * @param value Value read from the file.
 * @param allowed The values the demo knows.
 * @returns The value with its precise type, or `undefined`.
 */
function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((item) => item === value)
}

function isPosition(value: unknown): value is Position {
  return Array.isArray(value) && value.length >= 2 && value.every((item) => typeof item === 'number' && Number.isFinite(item))
}

/** A ring is a closed line with at least four positions. */
function isRing(value: unknown): value is Position[] {
  return Array.isArray(value) && value.length >= 4 && value.every(isPosition)
}

function parseGeometry(value: unknown): MultiPolygon | null {
  if (!isObject(value) || value.type !== 'MultiPolygon' || !Array.isArray(value.coordinates)) return null
  const polygons = value.coordinates.filter((polygon): polygon is Position[][] => Array.isArray(polygon) && polygon.every(isRing))
  return polygons.length > 0 ? { type: 'MultiPolygon', coordinates: polygons } : null
}

function parseLabels(value: unknown): LabelCode[] | null | undefined {
  if (value === null) return null
  if (!Array.isArray(value) || !value.every(isLabelCode)) return undefined
  return value
}

function parseVehicles(value: unknown): Vehicles | undefined {
  if (value === 'todos') return 'todos'
  if (!isObject(value)) return undefined
  const vehicles: Exclude<Vehicles, 'todos'> = {}
  if (value.tipos !== undefined) {
    if (!Array.isArray(value.tipos)) return undefined
    const types = value.tipos.map((type) => oneOf(type, VEHICLE_TYPES))
    if (types.some((type) => type === undefined)) return undefined
    vehicles.types = types as VehicleType[]
  }
  if (value.combustible !== undefined) {
    const fuel = oneOf(value.combustible, ['diesel', 'gasolina'] as const)
    if (!fuel) return undefined
    vehicles.fuel = fuel
  }
  if (typeof value.mmaMinimaKg === 'number') vehicles.minMassKg = value.mmaMinimaKg
  const note = text(value.nota)
  if (note) vehicles.note = note
  return vehicles
}

function parseSchedule(value: unknown): Schedule | null | undefined {
  if (value === null || value === undefined) return null
  if (!isObject(value) || !Array.isArray(value.tramos)) return undefined
  const days = oneOf(value.dias, DAYS)
  const ranges = value.tramos.map((range) =>
    isObject(range) &&
    typeof range.desde === 'string' &&
    typeof range.hasta === 'string' &&
    TIME.test(range.desde) &&
    TIME.test(range.hasta)
      ? { from: range.desde, to: range.hasta }
      : null,
  )
  if (!days || ranges.length === 0 || ranges.some((range) => range === null)) return undefined
  return { days, ranges: ranges as Schedule['ranges'], holidays: value.festivos === true }
}

/**
 * Reads one rule.
 *
 * @returns The rule, or `null` when a value is missing or unknown.
 */
function parseRule(value: unknown): ZoneRule | null {
  if (!isObject(value)) return null
  const access = oneOf(value.acceso, ACCESS)
  const scope = oneOf(value.alcance, ['zona', 'calles_senalizadas'] as const)
  const labels = parseLabels(value.etiquetas)
  const profile = oneOf(value.perfil, PROFILES)
  const vehicles = parseVehicles(value.vehiculos)
  const condition = oneOf(value.condicion, ['siempre', 'episodio_contaminacion'] as const)
  const schedule = parseSchedule(value.horario)
  if (!access || !scope || labels === undefined || !profile || !vehicles || !condition || schedule === undefined) return null
  if (typeof value.sanciona !== 'boolean') return null
  return {
    access,
    scope,
    labels,
    profile,
    vehicles,
    condition,
    fined: value.sanciona,
    from: date(value.desde),
    until: date(value.hasta),
    schedule,
    note: text(value.nota),
  }
}

function parseNextChange(fechas: unknown): Zone['nextChange'] {
  if (!isObject(fechas) || !isObject(fechas.proximoCambio)) return null
  const changeDate = date(fechas.proximoCambio.fecha)
  const description = text(fechas.proximoCambio.descripcion)
  return changeDate && description ? { date: changeDate, description } : null
}

/**
 * Reads one zone.
 *
 * @returns The zone, or `null` when it has no identifier, name or valid perimeter.
 */
function parseZone(value: unknown): Zone | null {
  if (!isObject(value)) return null
  const id = text(value.id)
  const name = text(value.nombre)
  const geometry = parseGeometry(value.geometria)
  if (!id || !name || !geometry) return null

  const rules = Array.isArray(value.reglas) ? value.reglas.map(parseRule).filter((rule): rule is ZoneRule => rule !== null) : []
  const editorial = isObject(value.editorial) ? value.editorial : {}
  const url = text(value.urlOficial)

  return {
    id,
    name,
    municipality: text(value.municipio) ?? name,
    // An unknown state is treated as unverified rather than guessed.
    sanctionState: oneOf(value.estadoSancion, SANCTION_STATES) ?? 'sin_verificar',
    confidence: oneOf(value.confianza, ['alta', 'media', 'baja'] as const) ?? 'baja',
    rules,
    summary: text(editorial.resumen),
    nextChange: parseNextChange(value.fechas),
    officialUrl: url && /^https?:\/\//.test(url) ? url : null,
    verifiedOn: date(value.verificadoEl),
    geometryPrecision: value.geometriaPrecision === 'oficial' ? 'oficial' : 'aproximada',
    geometry,
  }
}

/**
 * Reads the whole `zonas.json` file.
 *
 * @param json The file contents, already parsed with `JSON.parse`.
 * @param generatedAt Generation date taken from `meta.json`, or `null` when it is not available.
 * @returns The zones that could be read, the credits and how many zones were left out.
 * @throws {ZoneFormatError} When the file has no list of zones.
 */
export function parseAtlasZones(json: unknown, generatedAt: string | null = null): ZoneDataset {
  if (!isObject(json) || !Array.isArray(json.zonas)) {
    throw new ZoneFormatError('The file does not contain an Atlas ZBE list of zones.')
  }
  const zones = json.zonas.map(parseZone).filter((zone): zone is Zone => zone !== null)
  const attribution = Array.isArray(json.attribution) ? json.attribution.filter((line): line is string => typeof line === 'string') : []
  return { zones, attribution, generatedAt, skipped: json.zonas.length - zones.length }
}
