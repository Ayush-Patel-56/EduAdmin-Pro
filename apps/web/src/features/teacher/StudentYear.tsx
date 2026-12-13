import { ApiError } from '@/lib/api'
import { reportsBase, useStudentReport } from '@/features/student-reports/api'
import { StudentPerformanceCards } from './StudentPerformanceCards'

/** The student's year so far (their 5-in-1 report, which a teacher can read for their own batches). */
export function StudentYear({ studentId }: { studentId: string }) {
  const report = useStudentReport(reportsBase(), studentId, null)
  // The roster also lists students of the teacher's programs in other batches; their report is a 404 for this teacher.
  const outsideBatches = report.error instanceof ApiError && report.error.status === 404
  return <StudentPerformanceCards report={report.data} loading={report.isPending} error={report.error?.message ?? null} outsideBatches={outsideBatches} />
}
