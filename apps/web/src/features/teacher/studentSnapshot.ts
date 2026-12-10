import { sourceNote, type Grade, type StudentReport } from '@/features/student-reports/api'

export type StudentSnapshot = {
  performance: { percent: number; grade: Grade | null; testsTaken: number; note: string | null } | null
  attendance: { rate: number; present: number; late: number; absent: number; excused: number; classes: number; note: string | null } | null
  recentTests: StudentReport['performance']['tests']
}

/**
 * What the teacher's student panel shows, from the student's 5-in-1 report for
 * this academic year: the overall % (tests, else term marks), attendance
 * (classes, else the report sheets' %) and the five latest tests.
 */
export function studentSnapshot(report: StudentReport): StudentSnapshot {
  const s = report.summary
  const a = report.feedback.attendance
  return {
    performance:
      s.overallPercent === null ? null : { percent: s.overallPercent, grade: s.grade, testsTaken: s.testsTaken, note: sourceNote(s.overallFrom) },
    attendance:
      s.attendanceRate === null
        ? null
        : { rate: s.attendanceRate, present: a.present, late: a.late, absent: a.absent, excused: a.excused, classes: a.classes, note: sourceNote(s.attendanceFrom) },
    recentTests: [...report.performance.tests].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 5),
  }
}
