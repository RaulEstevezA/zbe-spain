/**
 * Readable descriptions of the zone data, in Spanish and English.
 *
 * Pure functions, separate from the panel that shows them, so they can be tested.
 * Dates are formatted with the page language; texts written by Atlas ZBE (summaries
 * and notes) are only available in Spanish and are shown as they are.
 */
import { LOCALES, type Language } from '../i18n/language'
import type { Access, SanctionState, Schedule, ZoneRule } from './zone'

/** What Atlas ZBE says about the zone as a whole (`estadoSancion`). */
export const SANCTION_STATE_TEXTS: Record<SanctionState, Record<Language, string>> = {
  sanciona: { es: 'Restricciones en vigor, con multas', en: 'Restrictions in force, with fines' },
  aviso: { es: 'Restricciones en periodo de aviso, sin multas', en: 'Restrictions in a warning period, no fines' },
  aprobada_sin_aplicar: { es: 'Aprobada, con restricciones más adelante', en: 'Approved, with restrictions later on' },
  solo_episodios: { es: 'Solo restringe en episodios de contaminación', en: 'Only restricts during pollution episodes' },
  suspendida: { es: 'Anulada o suspendida', en: 'Annulled or suspended' },
  sin_restricciones: { es: 'Existe, pero no restringe el acceso', en: 'Exists, but does not restrict access' },
  sin_verificar: { es: 'Sin confirmar', en: 'Not confirmed' },
}

const ACCESS_TEXTS: Record<Access, Record<Language, string>> = {
  prohibido: { es: 'Prohibido entrar', en: 'No entry' },
  solo_autorizados: { es: 'Solo vehículos autorizados', en: 'Authorised vehicles only' },
  condicionado: { es: 'Acceso con condiciones', en: 'Access with conditions' },
  solo_aparcamiento: { es: 'Solo para ir a un aparcamiento', en: 'Only to reach a car park' },
}

const DAYS_TEXTS: Record<Schedule['days'], Record<Language, string>> = {
  'L-V': { es: 'de lunes a viernes', en: 'Monday to Friday' },
  'L-S': { es: 'de lunes a sábado', en: 'Monday to Saturday' },
  'L-D': { es: 'todos los días', en: 'every day' },
}

/**
 * Formats a `YYYY-MM-DD` date in the page language, without time zone shifts.
 *
 * @param date The date as published.
 * @param language The page language.
 */
export function formatDate(date: string, language: Language): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)),
  )
}

/**
 * Describes when a rule applies.
 *
 * @param schedule The rule's schedule, or `null` for at all times.
 * @param language The page language.
 * @returns For example "de lunes a viernes, 07:00–20:00".
 */
export function scheduleText(schedule: Schedule | null, language: Language): string {
  const allDay = (range: { from: string; to: string }) => range.from === '00:00' && range.to === '24:00'
  if (schedule === null || (schedule.days === 'L-D' && schedule.ranges.every(allDay))) {
    return language === 'en' ? 'at all times' : 'a todas horas'
  }
  const days = DAYS_TEXTS[schedule.days][language]
  if (schedule.ranges.every(allDay)) return days
  const ranges = schedule.ranges.map((range) => `${range.from}–${range.to}`).join(', ')
  return `${days}, ${ranges}`
}

/**
 * Describes a rule in one line: what it does, when, and whether it is fined.
 *
 * @param rule The rule.
 * @param language The page language.
 * @returns For example "Prohibido entrar · de lunes a viernes, 07:00–20:00 · con multa".
 */
export function ruleText(rule: ZoneRule, language: Language): string {
  const parts = [ACCESS_TEXTS[rule.access][language], scheduleText(rule.schedule, language)]
  parts.push(rule.fined ? (language === 'en' ? 'fined' : 'con multa') : language === 'en' ? 'warnings only' : 'solo avisos')
  if (rule.until) {
    parts.push(language === 'en' ? `until ${formatDate(rule.until, language)}` : `hasta el ${formatDate(rule.until, language)}`)
  }
  return parts.join(' · ')
}
