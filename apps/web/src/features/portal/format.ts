import { clock12, datePartsOf, monthName, weekdayName } from '@/lib/dates'

// Every date and time the app shows goes through these helpers, so the format is the same on
// every page and in every browser. Instants (timestamps) are shown in IST; calendar dates
// ("2026-10-01") are shown as written, whatever the browser's time zone.

const calendarDay = (isoDate: string) => datePartsOf(new Date(`${isoDate}T00:00:00Z`), 'UTC')

/** "10 Oct 2026": the IST date of a timestamp. */
export const formatDate = (iso: string) => {
  const p = datePartsOf(new Date(iso), 'IST')
  return `${p.day} ${monthName(p.month, 'short')} ${p.year}`
}

/** "Saturday, 10 Oct 2026": the IST date of an instant (e.g. now). */
export const formatLongDate = (date: Date) => {
  const p = datePartsOf(date, 'IST')
  return `${weekdayName(p.weekday, 'long')}, ${p.day} ${monthName(p.month, 'short')} ${p.year}`
}

/** "10 Oct 2026, 2:30 PM": a timestamp in IST. */
export const formatDateTime = (iso: string) => {
  const p = datePartsOf(new Date(iso), 'IST')
  return `${p.day} ${monthName(p.month, 'short')} ${p.year}, ${clock12(p.hour, p.minute)}`
}

/** A calendar date ("2026-10-01") as "1 Oct 2026", the same in every browser time zone. */
export const formatDay = (isoDate: string) => {
  const p = calendarDay(isoDate)
  return `${p.day} ${monthName(p.month, 'short')} ${p.year}`
}

/** "1 Oct" for a calendar date. */
export const formatDayMonth = (isoDate: string) => {
  const p = calendarDay(isoDate)
  return `${p.day} ${monthName(p.month, 'short')}`
}

/** "Thursday, 1 Oct 2026" for a calendar date. */
export const formatWeekdayDay = (isoDate: string) => {
  const p = calendarDay(isoDate)
  return `${weekdayName(p.weekday, 'long')}, ${p.day} ${monthName(p.month, 'short')} ${p.year}`
}

/** "Thursday, 1 October 2026" for a calendar date. */
export const formatFullDay = (isoDate: string) => {
  const p = calendarDay(isoDate)
  return `${weekdayName(p.weekday, 'long')}, ${p.day} ${monthName(p.month, 'long')} ${p.year}`
}

/** "Oct 2026" for any date in the month. */
export const formatMonthYear = (isoDate: string) => {
  const p = calendarDay(isoDate)
  return `${monthName(p.month, 'short')} ${p.year}`
}

/** "October 2026" for any date in the month. */
export const formatMonthTitle = (isoDate: string) => {
  const p = calendarDay(isoDate)
  return `${monthName(p.month, 'long')} ${p.year}`
}

/** "THU" for a calendar date. */
export const formatWeekdayShort = (isoDate: string) => weekdayName(calendarDay(isoDate).weekday, 'short').toUpperCase()

/** "2:30 PM": the IST time of a timestamp. */
export const formatClock = (iso: string) => {
  const p = datePartsOf(new Date(iso), 'IST')
  return clock12(p.hour, p.minute)
}

/** A 24-hour "14:05" as "2:05 PM". */
export function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return clock12(h, m)
}

/** The placeholder for an empty value. */
export const dash = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : String(v))
