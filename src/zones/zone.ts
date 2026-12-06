/**
 * Low emission zone model used by the whole application.
 *
 * Field names are in English; the enumerated values keep the Spanish codes published by
 * Atlas ZBE (https://datos.atlaszbe.es/v1/, schema in schema/zonas.schema.json of the
 * atlaszbe-datos repository), so they can be compared with the source without a mapping
 * table. Only the fields the demo uses are kept.
 */
import type { MultiPolygon } from 'geojson'
import type { LabelCode } from '../labels/labels'

/** Situation for drivers today, as summarised by Atlas ZBE (`estadoSancion`). */
export type SanctionState =
  'sanciona' | 'aviso' | 'aprobada_sin_aplicar' | 'solo_episodios' | 'suspendida' | 'sin_restricciones' | 'sin_verificar'

/** What a rule does with the vehicles it affects (`acceso`). */
export type Access = 'prohibido' | 'solo_autorizados' | 'condicionado' | 'solo_aparcamiento'

/** Who the rule applies to (`perfil`). */
export type Profile = 'todos' | 'no_domiciliados' | 'domiciliados' | 'residentes_zona'

/** Vehicle types named by the rules. */
export type VehicleType = 'turismo' | 'moto' | 'ciclomotor' | 'furgoneta' | 'camion' | 'autobus'

/** Vehicles a rule applies to: every vehicle, or only some of them. */
export type Vehicles =
  | 'todos'
  | {
      types?: VehicleType[]
      fuel?: 'diesel' | 'gasolina'
      minMassKg?: number
      note?: string
    }

/** Days and time ranges in which a rule applies. Times are `HH:MM`, with `24:00` as end of day. */
export interface Schedule {
  days: 'L-V' | 'L-S' | 'L-D'
  ranges: { from: string; to: string }[]
  /** Whether the rule also applies on public holidays. */
  holidays: boolean
}

/** One access rule of a zone. */
export interface ZoneRule {
  access: Access
  /** `zona`: the whole perimeter; `calles_senalizadas`: only signposted streets inside it. */
  scope: 'zona' | 'calles_senalizadas'
  /** Labels affected, or `null` when the rule does not depend on the label (every vehicle). */
  labels: LabelCode[] | null
  profile: Profile
  vehicles: Vehicles
  /** `siempre`, or only during a declared pollution episode. */
  condition: 'siempre' | 'episodio_contaminacion'
  /** Whether breaking the rule is fined; `false` during warning periods. */
  fined: boolean
  /** First day the rule applies (`YYYY-MM-DD`), or `null` when unknown. */
  from: string | null
  /** Last day the rule applies, or `null` when it has no end. */
  until: string | null
  /** When the rule applies, or `null` for at all times. */
  schedule: Schedule | null
  note: string | null
}

/** A low emission zone. */
export interface Zone {
  id: string
  name: string
  municipality: string
  sanctionState: SanctionState
  /** How well Atlas ZBE could confirm the data: `alta`, `media` or `baja`. */
  confidence: 'alta' | 'media' | 'baja'
  rules: ZoneRule[]
  /** Short explanation written by Atlas ZBE, in Spanish, or `null`. */
  summary: string | null
  /** Next announced change, or `null`. */
  nextChange: { date: string; description: string } | null
  /** Official page of the city council, or `null`. */
  officialUrl: string | null
  /** Date Atlas ZBE last checked the zone (`YYYY-MM-DD`). */
  verifiedOn: string | null
  /** Whether the perimeter is the official one or drawn approximately. */
  geometryPrecision: 'oficial' | 'aproximada'
  geometry: MultiPolygon
}

/** Every zone published by the source, with what is needed to credit it. */
export interface ZoneDataset {
  zones: Zone[]
  /** Credits required by the licence, one line per source, in Spanish. */
  attribution: string[]
  /** When the source generated the data (ISO 8601), or `null` when unknown. */
  generatedAt: string | null
  /** Zones left out because their data could not be read. */
  skipped: number
}
