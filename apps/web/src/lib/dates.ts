/** Today's calendar date in India as YYYY-MM-DD (schools run on IST, wherever the browser is). */
export function todayIst(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
}

/** The academic year ("2026-2027") that today (IST) falls in, for a school whose year starts in `startMonth` (1-12). */
export function academicYearIst(startMonth: number, now = new Date()): string {
  const [year, month] = todayIst(now).split('-').map(Number)
  const start = month >= startMonth ? year : year - 1
  return `${start}-${start + 1}`
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const IST_OFFSET_MS = 330 * 60_000

/** The calendar fields of an instant, read in IST (India has no daylight saving) or in UTC. */
export type DateParts = { year: number; month: number; day: number; weekday: number; hour: number; minute: number }

export function datePartsOf(date: Date, zone: 'IST' | 'UTC'): DateParts {
  const d = zone === 'IST' ? new Date(date.getTime() + IST_OFFSET_MS) : date
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: d.getUTCDay(), hour: d.getUTCHours(), minute: d.getUTCMinutes() }
}

/**
 * Month and day names, spelled by us rather than by the browser's locale data, so every
 * page writes "Sep" (not "Sept") and "Oct 2026" the same way in every browser.
 */
export const monthName = (month: number, style: 'short' | 'long') => (style === 'long' ? MONTHS[month - 1] : MONTHS[month - 1].slice(0, 3))
export const weekdayName = (weekday: number, style: 'short' | 'long') => (style === 'long' ? WEEKDAYS[weekday] : WEEKDAYS[weekday].slice(0, 3))

/** "2:05 PM" from a 24-hour hour and minute. */
export const clock12 = (hour: number, minute: number) => `${((hour + 11) % 12) + 1}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`

/** "5 min ago", "3 h ago", "2 Oct". */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`
  const p = datePartsOf(new Date(iso), 'IST')
  return `${p.day} ${monthName(p.month, 'short')}`
}
