import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { StudentReport } from '@/features/student-reports/api'
import { StudentPerformanceCards } from './StudentPerformanceCards'
import { studentSnapshot } from './studentSnapshot'

const test = (id: string, date: string, marks: number | null, present = true) => ({
  id, title: `Test ${id}`, type: 'UNIT_TEST', subject: 'Physics', date, present, marks, totalMarks: 16,
  percent: marks === null ? null : (marks / 16) * 100, grade: null, rank: null, of: null, percentile: null,
})
const report = (over: Partial<Record<'summary' | 'tests' | 'attendance', unknown>> = {}) =>
  ({
    summary: { overallPercent: 81.25, grade: 'A+', testsTaken: 2, overallFrom: 'TESTS', attendanceRate: 75, attendanceFrom: 'CLASSES', ...(over.summary as object) },
    performance: { subjects: [], tests: (over.tests as unknown[]) ?? [test('a', '2026-12-08', 16), test('b', '2026-12-01', 10)] },
    feedback: { attendance: { present: 2, late: 1, absent: 1, excused: 0, classes: 4, rate: 75, ...(over.attendance as object) } },
  }) as unknown as StudentReport

describe('studentSnapshot', () => {
  it("takes the year's overall %, grade and tests sat from the report", () => {
    expect(studentSnapshot(report()).performance).toEqual({ percent: 81.25, grade: 'A+', testsTaken: 2, note: null })
  })

  it('says when the overall comes from term marks, and is empty with nothing recorded', () => {
    expect(studentSnapshot(report({ summary: { overallFrom: 'TERM_MARKS', testsTaken: 0 } })).performance?.note).toBe('from term marks')
    expect(studentSnapshot(report({ summary: { overallPercent: null, grade: null, testsTaken: 0, overallFrom: null } })).performance).toBeNull()
  })

  it('class attendance with its counts; the report sheets’ % when no class was marked', () => {
    expect(studentSnapshot(report()).attendance).toEqual({ rate: 75, present: 2, late: 1, absent: 1, excused: 0, classes: 4, note: null })
    const sheets = studentSnapshot(report({ summary: { attendanceRate: 92, attendanceFrom: 'REPORT_SHEETS' }, attendance: { classes: 0, present: 0, late: 0, absent: 0, rate: null } }))
    expect(sheets.attendance).toMatchObject({ rate: 92, classes: 0, note: 'from report sheets' })
    expect(studentSnapshot(report({ summary: { attendanceRate: null, attendanceFrom: null }, attendance: { classes: 0, present: 0, late: 0, absent: 0, rate: null } })).attendance).toBeNull()
  })

  it('the five latest tests, newest first, an absence included', () => {
    const tests = ['01', '03', '05', '02', '07', '04'].map((d) => test(d, `2026-12-${d}`, 8))
    tests.push(test('09', '2026-12-09', null, false))
    expect(studentSnapshot(report({ tests })).recentTests.map((t) => t.id)).toEqual(['09', '07', '05', '04', '03'])
  })
})

describe('StudentPerformanceCards', () => {
  it('shows the real figures instead of "no data" placeholders', () => {
    const html = renderToStaticMarkup(<StudentPerformanceCards report={report()} loading={false} error={null} />)
    expect(html).toContain('81.25%')
    expect(html).toContain('2 tests')
    expect(html).toContain('75%')
    expect(html).toContain('2 present')
    expect(html).toContain('1 late')
    expect(html).toContain('1 absent')
    expect(html).toContain('of 4 classes')
    expect(html).not.toContain('classs')
    expect(html).toContain('Test a')
    expect(html).toContain('16 / 16')
    expect(html).not.toContain('No performance data uploaded yet')
    expect(html).not.toContain('No tests logged')
  })

  it('one class reads "of 1 class"', () => {
    const one = report({ attendance: { present: 1, late: 0, absent: 0, classes: 1, rate: 100 }, summary: { attendanceRate: 100 } })
    expect(renderToStaticMarkup(<StudentPerformanceCards report={one} loading={false} error={null} />)).toContain('of 1 class<')
  })

  it("a student outside the teacher's own batches gets a short note, not a red error", () => {
    const html = renderToStaticMarkup(<StudentPerformanceCards report={undefined} loading={false} error={null} outsideBatches />)
    expect(html).toContain('Reports show for students in your own batches.')
    expect(html).not.toContain('not found')
  })

  it('says plainly when nothing is recorded yet, and marks an absence', () => {
    const empty = report({ summary: { overallPercent: null, grade: null, testsTaken: 0, overallFrom: null, attendanceRate: null, attendanceFrom: null }, attendance: { classes: 0, present: 0, late: 0, absent: 0, rate: null }, tests: [test('x', '2026-12-09', null, false)] })
    const html = renderToStaticMarkup(<StudentPerformanceCards report={empty} loading={false} error={null} />)
    expect(html).toContain('No test results or term marks this academic year yet.')
    expect(html).toContain('No attendance marked this academic year yet.')
    expect(html).toContain('Absent')
  })
})
