import { describe, expect, it } from 'vitest'
import { dash, formatClock, formatDate, formatDateTime, formatDay, formatDayMonth, formatFullDay, formatLongDate, formatMonthTitle, formatMonthYear, formatTime, formatWeekdayDay, formatWeekdayShort } from './format'

describe('date formatting', () => {
  it('writes September as Sep, like every other short month', () => {
    expect(formatDay('2026-09-01')).toBe('1 Sep 2026')
    expect(formatMonthYear('2026-09-15')).toBe('Sep 2026')
    expect(formatDayMonth('2026-09-30')).toBe('30 Sep')
  })

  it('shows timestamps on their IST date and clock', () => {
    // 20:00 UTC is 1:30 AM the next day in India.
    expect(formatDate('2026-10-09T20:00:00Z')).toBe('10 Oct 2026')
    expect(formatDateTime('2026-10-09T20:00:00Z')).toBe('10 Oct 2026, 1:30 AM')
    expect(formatClock('2026-10-10T09:00:00Z')).toBe('2:30 PM')
    expect(formatLongDate(new Date('2026-10-09T20:00:00Z'))).toBe('Saturday, 10 Oct 2026')
  })

  it('shows calendar days as written', () => {
    expect(formatWeekdayDay('2026-10-01')).toBe('Thursday, 1 Oct 2026')
    expect(formatFullDay('2026-10-01')).toBe('Thursday, 1 October 2026')
    expect(formatMonthTitle('2026-10-01')).toBe('October 2026')
    expect(formatWeekdayShort('2026-10-01')).toBe('THU')
  })

  it('writes clock times in 12-hour form', () => {
    expect(['00:05', '10:00', '12:30', '23:59'].map(formatTime)).toEqual(['12:05 AM', '10:00 AM', '12:30 PM', '11:59 PM'])
  })

  it('uses one placeholder for empty values', () => {
    expect([dash(null), dash(undefined), dash(''), dash(0), dash('RN-1')]).toEqual(['\u2014', '\u2014', '\u2014', '0', 'RN-1'])
  })
})
