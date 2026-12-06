/**
 * Decides what a zone means for one label at one moment.
 *
 * The demo checks a car journey made now by a visitor: a passenger car, not registered
 * in the city, with no personal exemption. For that case each zone gets a verdict:
 *
 * - `blocked`: a rule forbids entry now and is fined.
 * - `warning`: a rule forbids entry now, but only warnings are issued (no fines yet).
 * - `conditional`: some rule may affect the visitor, but it depends on something the demo
 *   cannot know or that does not hold now: another time of day, a pollution episode,
 *   the fuel, a limited number of days, parking only or only signposted streets.
 * - `allowed`: the zone has rules and none of them affects the label now.
 * - `unknown`: the source publishes no rules for the zone.
 *
 * Only `blocked` and `warning` cut a route (see {@link cutsRoute}): in both cases entering
 * is forbidden. Public holidays are not known, so every day is treated as a working day.
 */
import type { LabelCode } from '../labels/labels'
import type { LocalMoment } from './clock'
import type { Schedule, Zone, ZoneRule } from './zone'

/** Verdict of a zone for one label at one moment. */
export type Verdict = 'blocked' | 'warning' | 'conditional' | 'allowed' | 'unknown'

/** Why a rule that mentions the label does not forbid entry outright now. */
export type ConditionReason = 'schedule' | 'episodes' | 'fuel' | 'conditional_access' | 'parking_only' | 'signposted_streets'

/** A rule that affects the label, and how. */
export interface RuleEffect {
  rule: ZoneRule
  /** `null` when the rule forbids entry now; otherwise why it only may apply. */
  condition: ConditionReason | null
}

/** Result of {@link assessZone}. */
export interface Assessment {
  verdict: Verdict
  /** Rules that affect the label, forbidding first. Empty for `allowed` and `unknown`. */
  effects: RuleEffect[]
}

/** Highest number of the weekday each schedule covers (1 is Monday). */
const LAST_DAY: Record<Schedule['days'], number> = { 'L-V': 5, 'L-S': 6, 'L-D': 7 }

/**
 * Checks whether a schedule covers a moment. Ranges ending before they start, such as
 * 21:00 to 09:00, cross midnight.
 *
 * @param schedule The rule's schedule.
 * @param moment Local date and time.
 */
export function scheduleCovers(schedule: Schedule, moment: LocalMoment): boolean {
  if (moment.weekday > LAST_DAY[schedule.days]) return false
  return schedule.ranges.some(({ from, to }) =>
    from <= to ? moment.time >= from && moment.time < to : moment.time >= from || moment.time < to,
  )
}

/**
 * Checks whether a rule is in force on a date. A rule without a start date is taken
 * as already in force, because Atlas ZBE leaves it empty when the start is not known.
 */
function inForce(rule: ZoneRule, date: string): boolean {
  return (rule.from === null || rule.from <= date) && (rule.until === null || rule.until >= date)
}

/**
 * Checks whether a rule can affect a visitor's passenger car with the given label,
 * leaving aside when it applies.
 */
function concernsVisitorCar(rule: ZoneRule, label: LabelCode): boolean {
  if (rule.labels !== null && !rule.labels.includes(label)) return false
  if (rule.profile !== 'todos' && rule.profile !== 'no_domiciliados') return false
  if (rule.vehicles === 'todos') return true
  // Rules for heavy vehicles only, or for types that are not cars, do not concern a car.
  if (rule.vehicles.minMassKg !== undefined) return false
  return rule.vehicles.types === undefined || rule.vehicles.types.includes('turismo')
}

/**
 * Explains why a rule that concerns the visitor's car does not forbid entry outright now.
 *
 * @returns The reason, or `null` when the rule forbids entry now.
 */
function conditionOf(rule: ZoneRule, moment: LocalMoment): ConditionReason | null {
  if (rule.condition === 'episodio_contaminacion') return 'episodes'
  if (rule.access === 'condicionado') return 'conditional_access'
  if (rule.access === 'solo_aparcamiento') return 'parking_only'
  if (rule.scope === 'calles_senalizadas') return 'signposted_streets'
  if (rule.vehicles !== 'todos' && rule.vehicles.fuel !== undefined) return 'fuel'
  if (rule.schedule !== null && !scheduleCovers(rule.schedule, moment)) return 'schedule'
  return null
}

/**
 * Gives the verdict of a zone for a label at a moment.
 *
 * @param zone The zone to assess.
 * @param label The visitor's environmental label.
 * @param moment Spanish local date and time, see `spanishMoment`.
 * @returns The verdict and the rules that lead to it.
 */
export function assessZone(zone: Zone, label: LabelCode, moment: LocalMoment): Assessment {
  // A suspended zone, or one without restrictions, does not restrict anyone today,
  // even if the rules of its bylaw are still published.
  if (zone.sanctionState === 'suspendida' || zone.sanctionState === 'sin_restricciones') {
    return { verdict: 'allowed', effects: [] }
  }
  if (zone.rules.length === 0) return { verdict: 'unknown', effects: [] }

  const effects = zone.rules
    .filter((rule) => inForce(rule, moment.date) && concernsVisitorCar(rule, label))
    .map((rule) => ({ rule, condition: conditionOf(rule, moment) }))
    .sort((a, b) => Number(a.condition !== null) - Number(b.condition !== null))

  const forbidding = effects.filter((effect) => effect.condition === null)
  if (forbidding.some((effect) => effect.rule.fined)) return { verdict: 'blocked', effects }
  if (forbidding.length > 0) return { verdict: 'warning', effects }
  if (effects.length > 0) return { verdict: 'conditional', effects }
  return { verdict: 'allowed', effects }
}

/**
 * Whether a route should stop before entering a zone with this verdict.
 *
 * @param verdict The zone's verdict.
 */
export function cutsRoute(verdict: Verdict): boolean {
  return verdict === 'blocked' || verdict === 'warning'
}
