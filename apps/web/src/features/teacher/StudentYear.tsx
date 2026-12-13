import { ApiError } from '@/lib/api'
import { reportsBase, useStudentReport } from '@/features/student-reports/api'
import { useSchoolFeatureState } from '@/features/school-features/useSchoolFeatures'
import { StudentPerformanceCards } from './StudentPerformanceCards'

/**
 * The student's year so far. It comes from the Student Reports tool, so it waits for the
 * school's settings and is left out when Student Reports is turned off (the report route
 * would refuse it).
 */
export function StudentYear({ studentId }: { studentId: string }) {
  const { disabled, loading } = useSchoolFeatureState()
  if (loading || disabled?.includes('STUDENT_REPORTS')) return null
  return <StudentYearCards studentId={studentId} />
}

/** Their 5-in-1 report, which a teacher can read for their own batches. */
function StudentYearCards({ studentId }: { studentId: string }) {
  const report = useStudentReport(reportsBase(), studentId, null)
  // The roster also lists students of the teacher's programs in other batches; their report is a 404 for this teacher.
  const outsideBatches = report.error instanceof ApiError && report.error.status === 404
  return <StudentPerformanceCards report={report.data} loading={report.isPending} error={report.error?.message ?? null} outsideBatches={outsideBatches} />
}
