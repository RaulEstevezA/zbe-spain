/**
 * Local date and time in Spain, used to decide which rules apply now.
 *
 * Rules are written in local time, so the browser's own time zone cannot be used: a
 * visitor abroad would get the wrong rules. Peninsular time (Europe/Madrid) is used for
 * every zone; the Canary Islands are one hour behind, a difference the demo accepts and
 * documents.
 */

/** Moment in Spanish local time, split into the parts the rules use. */
export interface LocalMoment {
  /** `YYYY-MM-DD`. */
  date: string
  /** `HH:MM`, 24-hour. */
  time: string
  /** ISO weekday: 1 is Monday, 7 is Sunday. */
  weekday: number
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  weekday: 'short',
})

/**
 * Converts an instant to Spanish local time.
 *
 * @param instant The moment to convert, normally `new Date()`.
 * @returns Its local date, time and weekday.
 */
export function spanishMoment(instant: Date): LocalMoment {
  const parts = Object.fromEntries(FORMAT.formatToParts(instant).map((part) => [part.type, part.value]))
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
    weekday: WEEKDAYS.indexOf(parts.weekday ?? '') + 1,
  }
}
